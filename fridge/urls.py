from django.urls import path

from fridge import views

app_name = 'fridge'
urlpatterns = [
    path('create/', views.FridgeCreateAPI.as_view(), name='create'),
    path('join/', views.FridgeJoinAPIView.as_view(), name='join'),
    path('admin-list/', views.FridgeAdminListAPI.as_view(), name='admin-list'),
    path('admin-detail/<int:pk>/', views.FridgeAdminDetailAPI.as_view(), name='admin-detail'),
    path('dashboard/', views.FridgeDashboardPageView.as_view(), name='dashboard'),
    path('my-fridges/', views.FridgeListAPI.as_view(), name='user-list-api'),
    path('mine/', views.FridgeListTemplate.as_view(), name='user-list'),
    path("<int:pk>/", views.FridgeDetailUpdateDestroyAPIView.as_view(), name="detail-update"),
    path("<int:pk>/stock/", views.FridgeStockAddAPIView.as_view(), name="stock-add"),
    path('<int:pk>/view/', views.FridgeDetailTemplateView.as_view(), name='detail-page'),
]