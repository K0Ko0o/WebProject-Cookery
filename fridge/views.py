from django.views.generic.base import TemplateView
from rest_framework.generics import CreateAPIView, ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated, IsAdminUser

from fridge.models import Fridge, FridgeMembership
from fridge.serializers import FridgeSerializer, FridgeDetailSerializer


class FridgeCreateAPI(CreateAPIView):
    permission_classes = [IsAuthenticated]
    queryset = Fridge.objects.all()
    serializer_class = FridgeSerializer

    def perform_create(self, serializer):
        fridge = serializer.save()
        FridgeMembership.objects.create(fridge=fridge, user=self.request.user)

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