import secrets

from django.contrib.auth import get_user_model
from django.db import models, transaction, IntegrityError

from ingredients.models import Ingredient

UserModel = get_user_model()
def generate_invite_code():
    return secrets.token_urlsafe(6).upper()

class Fridge(models.Model):
    name = models.CharField(
        max_length=50,
    )
    owners = models.ManyToManyField(
        to=UserModel,
        through='FridgeMembership',
        related_name='fridges'
    )
    ingredients = models.ManyToManyField(
        to=Ingredient,
        through='FridgeStock',
        related_name='fridges'
    )
    invite_code = models.CharField(
        max_length=50,
        unique=True,
        editable=False,
    )

    def save(self, *args, **kwargs):
        if not self.invite_code:
            for _ in range(5):
                self.invite_code = generate_invite_code()
                try:
                    with transaction.atomic():
                        return super().save(*args, **kwargs)
                except IntegrityError:
                    self.invite_code = ''
            raise IntegrityError('Could not generate a unique invite_code for Fridge.')
        return super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.name

class FridgeMembership(models.Model):
    fridge = models.ForeignKey(
        to=Fridge,
        on_delete=models.CASCADE,
    )
    user = models.ForeignKey(
        to=UserModel,
        on_delete=models.CASCADE,
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['fridge', 'user'],
                name='unique_fridge_user_membership',
            )
        ]

class FridgeStock(models.Model):
    fridge = models.ForeignKey(
        to=Fridge,
        on_delete=models.CASCADE,
        related_name='fridge_stock'
    )
    user = models.ForeignKey(
        to=UserModel,
        on_delete=models.CASCADE,
        related_name='fridge_stock'
    )
    ingredient = models.ForeignKey(
        to=Ingredient,
        on_delete=models.CASCADE,
    )
    quantity = models.DecimalField(
        max_digits=8,
        decimal_places=2
    )
    expiration_date = models.DateField()
    added_at = models.DateField(
        auto_now_add=True
    )
