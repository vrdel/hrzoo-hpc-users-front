import logging
import pickle
from time import monotonic

from backend import serializers
from backend.models import SSHPublicKey

from backend.caching import entries, store

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from backend.dbmodels.apikey import HRZOOHasAPIKey


cache_logger = logging.getLogger('backend.caching.' + __name__)


class SshKeysAPI(APIView):
    permission_classes = (HRZOOHasAPIKey,)
    serializer_class = serializers.SshKeysSerializer

    def get(self, request):
        cache_started = monotonic()
        ret_data = store.get(entries.EXTERNAL_SSH_KEYS)
        if ret_data and cache_logger.isEnabledFor(logging.DEBUG):
            cache_logger.debug('store.get(): %s seconds=%.6f items=%d size_mb=%.6f',
                               entries.EXTERNAL_SSH_KEYS.name, monotonic() - cache_started,
                               len(ret_data),
                               len(pickle.dumps(ret_data, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)
        if ret_data is not None:
            return Response(ret_data, status=status.HTTP_200_OK)

        serializer = serializers.SshKeysSerializer(
            SSHPublicKey.objects.select_related('user').all(), many=True
        )
        cache_started = monotonic()
        store.set(entries.EXTERNAL_SSH_KEYS, serializer.data)
        if serializer.data and cache_logger.isEnabledFor(logging.DEBUG):
            cache_logger.debug('store.set(): %s seconds=%.6f items=%d size_mb=%.6f',
                               entries.EXTERNAL_SSH_KEYS.name, monotonic() - cache_started,
                               len(serializer.data),
                               len(pickle.dumps(serializer.data, protocol=pickle.HIGHEST_PROTOCOL)) / 1_000_000)

        return Response(serializer.data, status=status.HTTP_200_OK)
