from django.contrib.auth import get_user_model, authenticate, login, logout
from django.shortcuts import render
from rest_framework import status
from rest_framework.generics import CreateAPIView
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.renderers import TemplateHTMLRenderer
from rest_framework.response import Response
from rest_framework.reverse import reverse_lazy
from rest_framework.views import APIView

from accounts.serializers import UserSerializer

UserModel = get_user_model()

class RegisterUserView(CreateAPIView):
    queryset = UserModel.objects.all()
    serializer_class = UserSerializer
    template_name = 'accounts/registration.html'

class CurrentUserAPI(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            'id':self.request.user.id,
            'username':self.request.user.username,
            'is_staff':self.request.user.is_staff
        }
        )

class SessionLoginAPI(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')

        user = authenticate(request, username=username, password=password)
        if user is None:
            return Response({'detail': 'Invalid credential'}, status=status.HTTP_400_BAD_REQUEST)

        login(request, user)
        return Response({'detail': 'Session started', 'username': user.username, 'is_staff': user.is_staff})

class SessionLogoutAPI(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        logout(request)
        return Response({'detail': 'Session cleared'})
