from django.contrib.auth.mixins import LoginRequiredMixin
from django.db import transaction
from django.db.models import Model
from django.views.generic.base import TemplateView
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.generics import CreateAPIView, ListAPIView, RetrieveAPIView, RetrieveUpdateAPIView, \
    get_object_or_404
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from fridge.models import Fridge, FridgeMembership, FridgeStock
from fridge.serializers import FridgeDetailSerializer, FridgeStockSerializer, \
    FridgeStockCreateSerializer, FridgeCreateSerializer


class FridgeCreateAPI(CreateAPIView):
    permission_classes = [IsAuthenticated]
    queryset = Fridge.objects.all()
    serializer_class = FridgeCreateSerializer

    def perform_create(self, serializer):
        fridge = serializer.save()
        FridgeMembership.objects.create(fridge=fridge, user=self.request.user)

class FridgeJoinAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        code = (request.data.get('invite_code') or '').strip()
        if not code:
            return Response({"detail": "Invite code is needed"}, status=status.HTTP_400_BAD_REQUEST)

        fridge = get_object_or_404(Fridge, invite_code__iexact=code)
        _, created = FridgeMembership.objects.get_or_create(
            user=request.user,
            fridge=fridge,
        )

        if created:
            message = f"Joined {fridge.name}!"
        else:
            message = f"You are already a member of this fridge!"

        return Response({'id':fridge.id, "name": fridge.name, 'detail': message}, status=status.HTTP_200_OK)

class FridgeListAPI(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        fridges = (Fridge.objects.prefetch_related(
            'owners',
            'fridge_stock__ingredient',
            'fridge_stock__user',
        ).filter(owners=request.user)).distinct()

        serializer = FridgeDetailSerializer(fridges, many=True)
        return Response(data=serializer.data, status=status.HTTP_200_OK)

class FridgeListTemplate(TemplateView):
    template_name = 'fridge/my-fridges.html'

class FridgeDetailUpdateDestroyAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, pk):
        fridge =  get_object_or_404(Fridge, pk=pk)
        if not self.request.user.can_access_fridge(fridge):
            raise PermissionDenied('You are not part of this fridge!')
        return fridge

    def get(self, request, pk):
        fridge = self.get_object(pk)
        serializer = FridgeDetailSerializer(fridge)
        return Response(data=serializer.data, status=status.HTTP_200_OK)

    def put(self, request, pk):
        fridge = self.get_object(pk)
        serializer = FridgeDetailSerializer(fridge, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(data=serializer.data, status=status.HTTP_200_OK)

    def patch(self, request, pk):
        fridge = self.get_object(pk)
        serializer = FridgeDetailSerializer(fridge, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(data=serializer.data, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        fridge = self.get_object(pk=pk)
        fridge.delete()
        return Response(status=status.HTTP_200_OK)

class FridgeDetailTemplateView(LoginRequiredMixin, TemplateView):
    template_name = 'fridge/fridge-detail.html'

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['fridge_id'] = self.kwargs['pk']
        return context

class FridgeStockAddAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        fridge = get_object_or_404(Fridge, pk=pk)
        if not request.user.can_access_fridge(request.user, fridge):
            return Response(
                {"detail": "You do not have access to this fridge."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = FridgeStockCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        ingredient = serializer.validated_data["ingredient"]
        quantity = serializer.validated_data["quantity"]
        expiration_date = serializer.validated_data.get("expiration_date")

        with transaction.atomic():
            existing = (
                FridgeStock.objects.select_for_update()
                .filter(
                    fridge=fridge,
                    user=request.user,
                    ingredient=ingredient,
                    expiration_date=expiration_date,
                )
                .first()
            )
            if existing:
                existing.quantity += quantity
                existing.save(update_fields=["quantity"])
                stock_item = existing
                http_status = status.HTTP_200_OK
            else:
                stock_item = FridgeStock.objects.create(
                    fridge=fridge,
                    user=request.user,
                    ingredient=ingredient,
                    quantity=quantity,
                    expiration_date=expiration_date,
                )
                http_status = status.HTTP_201_CREATED

        return Response(FridgeStockSerializer(stock_item).data, status=http_status)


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