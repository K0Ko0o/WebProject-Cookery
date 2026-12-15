from django.contrib.auth import get_user_model
from django.db import models

from ingredients.models import Ingredient

UserModel = get_user_model()

class Fridge(models.Model):
    name = models.CharField(
        max_length=50,
    )
    owners = models.ManyToManyField(
        to=UserModel,
        related_name='owners'
    )
    ingredients = models.ManyToManyField(
        to=Ingredient,
        related_name='ingredients'
    )