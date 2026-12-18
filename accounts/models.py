from django.contrib.auth import get_user_model
from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.auth.models import PermissionsMixin, AbstractUser
from django.db import models

from accounts.managers import AppUserManager


class AppUser(AbstractBaseUser, PermissionsMixin):
    USERNAME_FIELD = 'username'
    REQUIRED_FIELDS = []

    username = models.CharField(
        max_length=100,
        unique=True,
    )
    email = models.EmailField(
        unique=True,
    )
    is_active = models.BooleanField(
        default=True,
    )
    is_staff = models.BooleanField(
        default=False,
    )

    objects = AppUserManager()

    def is_fridge_owner(self, fridge):
        return self.fridge_memberships.filter(
            fridge=fridge,
            role='owner'
        ).exists()

    def can_access_fridge(self, fridge):
        if not self.is_authenticated:
            return False
        if self.is_staff:
            return True
        from fridge.models import FridgeMembership
        return FridgeMembership.objects.filter(fridge=fridge, user=self).exists()

UserModel = get_user_model()

class Profile(models.Model):
    user = models.OneToOneField(
        UserModel,
        on_delete=models.CASCADE,
        primary_key=True,
    )
    first_name = models.CharField(
        max_length=30,
        null=True,
        blank=True
    )
    last_name = models.CharField(
        max_length=30,
        null=True,
        blank=True
    )
    bio = models.TextField(
        max_length=300,
        null=True,
        blank=True,
    )