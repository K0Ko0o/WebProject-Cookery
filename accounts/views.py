from django.contrib.auth import get_user_model
from django.shortcuts import render
from rest_framework.generics import CreateAPIView
from rest_framework.renderers import TemplateHTMLRenderer
from rest_framework.reverse import reverse_lazy

from accounts.serializers import UserSerializer

UserModel = get_user_model()

class RegisterUserView(CreateAPIView):
    queryset = UserModel.objects.all()
    serializer_class = UserSerializer
    template_name = 'accounts/registration.html'