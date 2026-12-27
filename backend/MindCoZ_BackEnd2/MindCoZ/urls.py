"""
URL configuration for MindCoZ project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path

from MindCoZ_BackEnd import views, singing, verification

urlpatterns = [
    path("api/register/code", verification.send_code),
    path("api/contact", views.contact),
    path("api/speech", singing.speech),
    path("api/sing", singing.sing),
    path("api/checkins", views.checkins),
    path("api/conversations", views.threads),
    path("api/conversations/<int:pk>", views.thread),
    path("api/observations", views.observations),
    path('admin/', admin.site.urls),
    path('api/health', views.health, name='api-health'),
    path('api/csrf', views.csrf_token, name='api-csrf'),
    path('api/login', views.login, name='api-login'),
    path('api/register', views.register, name='api-register'),
    path('api/logout', views.logout, name='api-logout'),
    path('api/chat', views.chat, name='api-chat'),
    path('api/history', views.history, name='api-history'),
    path('api/sensor', views.sensor, name='api-sensor'),
    path('api/sensor/history', views.sensor_history, name='api-sensor-history'),
    path('api/mood', views.mood, name='api-mood'),
    path('api/expression', views.expression, name='api-expression'),
    path('api/expression/latest', views.expression, name='api-expression-latest'),
    path('api/profile', views.profile, name='api-profile'),
    path('api/profile/data', views.delete_profile_data, name='api-profile-data'),
    path('api/emergency-contact', views.emergency_contact, name='api-emergency-contact'),
]
