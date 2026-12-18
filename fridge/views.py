from django.views.generic.base import TemplateView
from rest_framework import status
from rest_framework.generics import CreateAPIView, ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from fridge.models import Fridge, FridgeMembership
from fridge.serializers import FridgeSerializer, FridgeDetailSerializer


class FridgeCreateAPI(CreateAPIView):
    permission_classes = [IsAuthenticated]
    queryset = Fridge.objects.all()
    serializer_class = FridgeSerializer

    def perform_create(self, serializer):
        fridge = serializer.save()
        FridgeMembership.objects.create(fridge=fridge, user=self.request.user)

class FridgeListAPI(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        fridges = (Fridge.objects.prefetch_related(
            'owners',
            'fridge_stock__ingredient',
            'fridge_stock__user',
        ).filter(fridgemembership__user=request.user)).distinct()

        serializer = FridgeDetailSerializer(fridges, many=True)
        return Response(data=serializer.data, status=status.HTTP_200_OK)

class FridgeListTemplate(TemplateView):
    template_name = 'fridge/my-fridges.html'

class FridgeAdminListAPI(ListAPIView):
    permission_classes = [IsAdminUser]
    queryset = Fridge.objects.prefetch_related(
        'owners',
        'fridge_stock__ingredient',
        'fridge_stock__user',
    ).all()
    serializer_class = FridgeDetailSerializer

class FridgeAdminDetailAPI(RetrieveAPIView):
    permission_classes = [IsAdminUser]
    queryset = Fridge.objects.prefetch_related(
        'owners',
        'fridge_stock__ingredient',
        'fridge_stock__user',
    ).all()
    serializer_class = FridgeDetailSerializer

class FridgeDashboardPageView(TemplateView):
    template_name = 'fridge/dashboard.html'