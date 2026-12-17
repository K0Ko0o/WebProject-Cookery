from django.urls import path
from django.views.generic import TemplateView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView, TokenBlacklistView

from accounts import views

app_name = 'accounts'
urlpatterns = [
    path('auth/', TemplateView.as_view(template_name='accounts/registration.html'), name='auth-page'),
    path('register/', views.RegisterUserView.as_view(), name='register'),
    path('login/', TokenObtainPairView.as_view(), name='token_obtain'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', TokenBlacklistView.as_view(), name='token_blacklist'),
    path('me/', views.CurrentUserAPI.as_view(), name='me'),
    path('session-login/', views.SessionLoginAPI.as_view(), name='session-login'),
    path('session-logout/', views.SessionLogoutAPI.as_view(), name='session-logout'),
]