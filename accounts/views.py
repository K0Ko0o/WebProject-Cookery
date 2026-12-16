from django.contrib.auth import get_user_model
from django.shortcuts import render
from rest_framework.generics import CreateAPIView

from accounts.serializers import UserSerializer

UserModel = get_user_model()

class RegisterUserView(CreateAPIView):
    queryset = UserModel.objects.all()
    serializer_class = UserSerializer
