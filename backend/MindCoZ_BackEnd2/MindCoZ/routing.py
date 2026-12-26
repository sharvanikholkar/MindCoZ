from django.urls import re_path

from MindCoZ_BackEnd.consumers import RobotAuthenticationConsumer


websocket_urlpatterns = [
    re_path(r"^ws/robot/$", RobotAuthenticationConsumer.as_asgi()),
]
