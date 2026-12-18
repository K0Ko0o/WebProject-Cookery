from django.contrib.auth import get_user_model
from rest_framework import serializers

from fridge.models import Fridge, FridgeStock


class FridgeCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Fridge
        fields = ['id', 'name', 'invite_code']
        read_only_fields = ['id', 'invite_code']

UserModel = get_user_model()

class FridgeUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserModel
        fields = ['id', 'username']

class FridgeStockDetailSerializer(serializers.ModelSerializer):
    ingredient_name = serializers.CharField(source='ingredient.name', read_only=True)
    user_username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = FridgeStock
        fields = [
            'id',
            'ingredient',
            'ingredient_name',
            'user',
            'user_username',
            'quantity',
            'expiration_date',
            'added_at',
        ]


class FridgeDetailSerializer(serializers.ModelSerializer):
    owners = FridgeUserSerializer(many=True, read_only=True)
    stock = FridgeStockDetailSerializer(source='fridge_stock', many=True, read_only=True)

    class Meta:
        model = Fridge
        fields = ['id', 'name', 'owners', 'stock', 'invite_code']
        read_only_fields = ['id', 'owners', 'stock', 'invite_code']

class FridgeStockSerializer(serializers.ModelSerializer):
    ingredient_name = serializers.CharField(source="ingredient.name", read_only=True)
    user_username = serializers.CharField(source="user.username", read_only=True)

    class Meta:
        model = FridgeStock
        fields = [
            "id",
            "ingredient",
            "ingredient_name",
            "user",
            "user_username",
            "quantity",
            "expiration_date",
        ]
        read_only_fields = ["id", "user"]


class FridgeStockCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = FridgeStock
        fields = ["ingredient", "quantity", "expiration_date"]

    def validate_quantity(self, value):
        if value <= 0:
            raise serializers.ValidationError("Quantity must be greater than 0.")
        return value