from time import monotonic

from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from django.conf import settings
from backend.caching import entries, store
from django.utils import timezone

from dateutil.relativedelta import relativedelta

from backend import models
from backend.serializers_internal import ProjectExtendSerializer

import datetime
import logging
import pickle

logger = logging.getLogger('hrzoosignup.views')


cache_logger = logging.getLogger('backend.caching.' + __name__)


class ProjectExtend(APIView):
    authentication_classes = (SessionAuthentication,)
    permission_classes = (IsAuthenticated, )

    def post(self, request, **kwargs):
        projid = kwargs.get('projid')

        try:
            up_obj = models.UserProject.objects.get(project__identifier=projid, user=request.user, role__name='lead')

            new_date_end = datetime.datetime.strptime(request.data['date_end'], '%Y-%m-%d')
            new_date_end = new_date_end.date()

            if (new_date_end <= up_obj.project.date_end
                or (new_date_end > up_obj.project.date_end + relativedelta(months=settings.GRACE_MONTHS))):
                msg = {
                    'status': {
                        'code': status.HTTP_400_BAD_REQUEST,
                        'message': '{} - Malformed new date_end'.format(request.user.username)
                    }
                }
                logger.error(msg)
                return Response(msg, status=status.HTTP_400_BAD_REQUEST)

            if up_obj.project.state.name != 'approve-expire':
                msg = {
                    'status': {
                        'code': status.HTTP_400_BAD_REQUEST,
                        'message': '{} - Project is not in approve-expire state'.format(request.user.username)
                    }
                }
                logger.error(msg)
                return Response(msg, status=status.HTTP_400_BAD_REQUEST)

            # TODO: validate new date_end
            request.data['project'] = up_obj.project.pk
            request.data['date'] = timezone.now()
            request.data['approved'] = False
            serializer = ProjectExtendSerializer(data=request.data)

            if serializer.is_valid():
                serializer.save()

                state_extend = models.State.objects.get(name='submit-extend')
                p_obj = up_obj.project
                p_obj.state = state_extend
                p_obj.save()

                return Response(serializer.data, status=status.HTTP_201_CREATED)

            else:
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        except models.UserProject.DoesNotExist:
            err_response = {
                'status': {
                    'code': status.HTTP_404_NOT_FOUND,
                    'message': '{} - UserProject not found'.format(request.user.username)
                }
            }
            logger.error(err_response)
            return Response(err_response, status=status.HTTP_404_NOT_FOUND)

    def get(self, request, **kwargs):
        projid = kwargs.get('projid', None)

        if projid:
            if request.user.is_staff or request.user.is_superuser:
                ups_obj = models.UserProject.objects.filter(role__name='lead', project__identifier=projid)
            else:
                ups_obj = models.UserProject.objects.filter(user=request.user, role__name='lead', project__identifier=projid)
            interested_projects = ups_obj.values_list('project', flat=True)
            pes_obj = models.ProjectExtend.objects.filter(project__in=interested_projects)
            if pes_obj:
                serializer = ProjectExtendSerializer(pes_obj, many=True)
                return Response(serializer.data, status=status.HTTP_200_OK)
            else:
                return Response(list(), status=status.HTTP_200_OK)
        else:
            if request.user.is_staff or request.user.is_superuser:
                cache_started = monotonic()
                ret_data = store.get(entries.PROJECT_EXTENSIONS)
                if ret_data and cache_logger.isEnabledFor(logging.DEBUG):
                    cache_logger.debug('store.get(): %s seconds=%.6f items=%d size_mb=%.6f',
                                       entries.PROJECT_EXTENSIONS.name, monotonic() - cache_started,
                                       len(ret_data),
                                       len(pickle.dumps(ret_data, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)
                if ret_data is not None:
                    return Response(ret_data, status=status.HTTP_200_OK)
            if request.user.is_staff or request.user.is_superuser:
                ups_obj = models.UserProject.objects.filter(role__name='lead')
            else:
                ups_obj = models.UserProject.objects.filter(user=request.user, role__name='lead')
            interested_projects = ups_obj.values_list('project', flat=True)
            pes_obj = models.ProjectExtend.objects.filter(project__in=interested_projects)
            serializer = ProjectExtendSerializer(pes_obj, many=True)
            if request.user.is_staff or request.user.is_superuser:
                cache_started = monotonic()
                store.set(entries.PROJECT_EXTENSIONS, serializer.data)
                if serializer.data and cache_logger.isEnabledFor(logging.DEBUG):
                    cache_logger.debug('store.set(): %s seconds=%.6f items=%d size_mb=%.6f',
                                       entries.PROJECT_EXTENSIONS.name, monotonic() - cache_started,
                                       len(serializer.data),
                                       len(pickle.dumps(serializer.data, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)
            return Response(serializer.data, status=status.HTTP_200_OK)
