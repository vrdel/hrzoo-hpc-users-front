import logging
import pickle
from time import monotonic

from backend import models
from backend.serializers_internal import UserSerializerFiltered

from django.contrib.auth import get_user_model
from django.db.models import Count, Prefetch
from backend.response_queries import users_for_response
from backend.caching import entries, store

from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView


cache_logger = logging.getLogger('backend.caching.' + __name__)


class UsersInfoOps(APIView):
    authentication_classes = (SessionAuthentication,)
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if request.user.is_staff or request.user.is_superuser:
            extract_users = []
            cache_started = monotonic()
            ret_data = store.get(entries.STAFF_USERS)
            if ret_data and cache_logger.isEnabledFor(logging.DEBUG):
                cache_logger.debug('store.get(): %s seconds=%.6f items=%d size_mb=%.6f',
                                   entries.STAFF_USERS.name, monotonic() - cache_started,
                                   len(ret_data),
                                   len(pickle.dumps(ret_data, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)
            if ret_data is not None:
                return Response(ret_data, status=status.HTTP_200_OK)

            users = get_user_model().objects.filter(is_staff=True)
            for user in users:
                extract_users.append(
                    {
                        'first_name': user.first_name,
                        'last_name': user.last_name,
                        'username': user.username
                    }
                )
            cache_started = monotonic()
            store.set(entries.STAFF_USERS, extract_users)
            if extract_users and cache_logger.isEnabledFor(logging.DEBUG):
                cache_logger.debug('store.set(): %s seconds=%.6f items=%d size_mb=%.6f',
                                   entries.STAFF_USERS.name, monotonic() - cache_started,
                                   len(extract_users),
                                   len(pickle.dumps(extract_users, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)
            return Response(extract_users, status=status.HTTP_200_OK)

        else:
            err_response = {
                'status': {
                    'code': status.HTTP_401_UNAUTHORIZED,
                    'message': '{} - Not allowed to view the ops users'.format(request.user.username)
                }
            }
            return Response(err_response, status=status.HTTP_401_UNAUTHORIZED)


class UsersInfoInactive(APIView):
    authentication_classes = (SessionAuthentication,)
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if request.user.is_staff or request.user.is_superuser:
            cache_started = monotonic()
            ret_data = store.get(entries.INACTIVE_USERS)
            if ret_data and cache_logger.isEnabledFor(logging.DEBUG):
                cache_logger.debug('store.get(): %s seconds=%.6f items=%d size_mb=%.6f',
                                   entries.INACTIVE_USERS.name, monotonic() - cache_started,
                                   len(ret_data),
                                   len(pickle.dumps(ret_data, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)
            # Rebuild cached responses written before usernames were included.
            if ret_data is not None and all("person_username" in user for user in ret_data):
                return Response(ret_data, status=status.HTTP_200_OK)

            users = models.User.objects.filter(status=False).annotate(
                ssh_key_count=Count('sshpublickey')
            ).prefetch_related(
                Prefetch('userproject_set', queryset=models.UserProject.objects.select_related(
                    'project__state', 'project__project_type', 'role'
                )),
                Prefetch('userprojecthistory_set', queryset=models.UserProjectHistory.objects.select_related(
                    'project__state', 'project__project_type'
                )),
            )

            users_noproject, users_inactiveprojects = list(), list()
            for user in users:
                userprojects = user.userproject_set.all()
                history_projects = user.userprojecthistory_set.all()

                projects_list = [{
                    "identifier": userproject.project.identifier,
                    "state": userproject.project.state.name,
                    "role": userproject.role.name,
                    "type": userproject.project.project_type.name
                } for userproject in userprojects]

                projects_list += [{
                    "identifier": hp.project_identifier,
                    "state": hp.project.state.name if hp.project and hp.project.state else "",
                    "role": hp.role,
                    "type": hp.project.project_type.name if hp.project and hp.project.project_type else "",
                } for hp in history_projects]

                ssh_keys = user.ssh_key_count

                if not projects_list:
                    users_noproject.append({
                        "username": user.username,
                        "person_username": user.person_username,
                        "first_name": user.first_name,
                        "last_name": user.last_name,
                        "person_institution": user.person_institution,
                        "person_mail": user.person_mail,
                        "ssh_key": ssh_keys > 0,
                        "n_ssh_key": ssh_keys,
                        "projects": [],
                        "date_joined":
                            user.date_joined.strftime("%Y-%m-%d %H:%M:%S")
                    })
                else:
                    users_inactiveprojects.append({
                        "username": user.username,
                        "person_username": user.person_username,
                        "first_name": user.first_name,
                        "last_name": user.last_name,
                        "person_institution": user.person_institution,
                        "person_mail": user.person_mail,
                        "ssh_key": ssh_keys > 0,
                        "n_ssh_key": ssh_keys,
                        "projects": projects_list,
                        "date_joined":
                            user.date_joined.strftime("%Y-%m-%d %H:%M:%S")
                    })

            cache_started = monotonic()
            store.set(entries.INACTIVE_USERS,
                      users_noproject + users_inactiveprojects)
            if users_noproject + users_inactiveprojects and cache_logger.isEnabledFor(logging.DEBUG):
                cache_logger.debug('store.set(): %s seconds=%.6f items=%d size_mb=%.6f',
                                   entries.INACTIVE_USERS.name, monotonic() - cache_started,
                                   len(users_noproject + users_inactiveprojects),
                                   len(pickle.dumps(users_noproject + users_inactiveprojects, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)

            return Response(users_noproject + users_inactiveprojects,
                            status=status.HTTP_200_OK)

        else:
            err_response = {
                'status': {
                    'code': status.HTTP_401_UNAUTHORIZED,
                    'message': '{} - Not allowed to view the inactive users'.format(request.user.username)
                }
            }
            return Response(err_response, status=status.HTTP_401_UNAUTHORIZED)


class UsersInfo(APIView):
    authentication_classes = (SessionAuthentication,)
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if request.user.is_staff or request.user.is_superuser:
            cache_started = monotonic()
            ret_data = store.get(entries.USERS)
            if ret_data and cache_logger.isEnabledFor(logging.DEBUG):
                cache_logger.debug('store.get(): %s seconds=%.6f items=%d size_mb=%.6f',
                                   entries.USERS.name, monotonic() - cache_started,
                                   len(ret_data),
                                   len(pickle.dumps(ret_data, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)
            if ret_data is not None:
                return Response(ret_data, status=status.HTTP_200_OK)

            users = get_user_model().objects.annotate(
                ssh_key_count=Count('sshpublickey')
            ).prefetch_related(
                Prefetch('userproject_set', queryset=models.UserProject.objects.select_related(
                    'project__state', 'project__project_type', 'role'
                ))
            )
            lead = models.Role.objects.get(name="lead")
            collaborator = models.Role.objects.get(name="collaborator")

            resp_users = list()
            for user in users:
                userprojects = user.userproject_set.all()
                active_userprojects = [
                    p for p in userprojects if p.project.state.name == "approve"
                ]
                projects_lead = sorted(
                    [up for up in active_userprojects if up.role == lead],
                    key=lambda k: k.project.identifier
                )
                projects_collab = sorted(
                    [up for up in active_userprojects if up.role == collaborator],
                    key=lambda k: k.project.identifier
                )
                projects = projects_lead + projects_collab
                ssh_keys = user.ssh_key_count
                if len(projects) > 0:
                    resp_users.append({
                        "username": user.username,
                        "first_name": user.first_name,
                        "last_name": user.last_name,
                        "person_institution": user.person_institution,
                        "person_mail": user.person_mail,
                        "person_username": user.person_username,
                        "ssh_key": ssh_keys > 0,
                        "n_ssh_key": ssh_keys,
                        "projects": [{
                            "identifier": userproject.project.identifier,
                            "state": userproject.project.state.name,
                            "role": userproject.role.name,
                            "type": userproject.project.project_type.name
                        } for userproject in projects],
                        "date_joined":
                            user.date_joined.strftime("%Y-%m-%d %H:%M:%S")
                    })

            cache_started = monotonic()
            store.set(entries.USERS, resp_users)
            if resp_users and cache_logger.isEnabledFor(logging.DEBUG):
                cache_logger.debug('store.set(): %s seconds=%.6f items=%d size_mb=%.6f',
                                   entries.USERS.name, monotonic() - cache_started,
                                   len(resp_users),
                                   len(pickle.dumps(resp_users, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)

            return Response(resp_users, status=status.HTTP_200_OK)

        else:
            err_response = {
                'status': {
                    'code': status.HTTP_401_UNAUTHORIZED,
                    'message': '{} - Not allowed to view the active users'.format(request.user.username)
                }
            }
            return Response(err_response, status=status.HTTP_401_UNAUTHORIZED)


class UserInfo(APIView):
    authentication_classes = (SessionAuthentication,)
    permission_classes = (IsAuthenticated,)

    def get(self, request, username):
        if request.user.is_staff or request.user.is_superuser:
            user_model = get_user_model()
            try:
                target_user = users_for_response().get(username=username)
                target_user = UserSerializerFiltered(target_user)

                return Response(target_user.data, status=status.HTTP_200_OK)

            except user_model.DoesNotExist:
                err_response = {
                    'status': {
                        'code': status.HTTP_404_NOT_FOUND,
                        'message': '{} - User with username {} not found'.format(request.user.username, username)
                    }
                }
                return Response(err_response, status=status.HTTP_404_NOT_FOUND)
        else:
            err_response = {
                'status': {
                    'code': status.HTTP_401_UNAUTHORIZED,
                    'message': '{} - Not allowed to view the details of user'.format(request.user.username)
                }
            }
            return Response(err_response, status=status.HTTP_401_UNAUTHORIZED)
