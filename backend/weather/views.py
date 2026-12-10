
import requests

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated


class WeatherView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Default location when the user has no registered farm
        latitude = -1.2921
        longitude = 36.8219
        location_name = "Nairobi, Kenya"
        farm_name = None

        # Check whether the logged-in user has registered a farm
        farm = request.user.farms.first()

        if farm:
            farm_name = farm.name

            # Use the farm's location to find its coordinates
            try:
                geo_response = requests.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={
                        "name": farm.location,
                        "count": 1,
                        "language": "en",
                        "format": "json"
                    },
                    timeout=15
                )

                geo_response.raise_for_status()
                geo_data = geo_response.json()

                results = geo_data.get("results", [])

                if results:
                    latitude = float(results[0]["latitude"])
                    longitude = float(results[0]["longitude"])

                    location_name = results[0].get(
                        "name",
                        farm.location
                    )

                    country = results[0].get("country")

                    if country:
                        location_name = f"{location_name}, {country}"
                else:
                    location_name = farm.location

            except requests.RequestException:
                return Response(
                    {
                        "error": "Unable to find your farm's location. Please try again."
                    },
                    status=503
                )

        # Allow manually supplied coordinates when needed
        if "latitude" in request.query_params or "longitude" in request.query_params:
            try:
                latitude = float(
                    request.query_params.get("latitude", latitude)
                )
                longitude = float(
                    request.query_params.get("longitude", longitude)
                )

                if not (
                    -90 <= latitude <= 90
                    and -180 <= longitude <= 180
                ):
                    return Response(
                        {"error": "Invalid latitude or longitude."},
                        status=400
                    )

            except ValueError:
                return Response(
                    {
                        "error": "Latitude and longitude must be valid numbers."
                    },
                    status=400
                )

            location_name = "Custom location"

        # Retrieve weather forecast
        try:
            response = requests.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": latitude,
                    "longitude": longitude,
                    "current": [
                        "temperature_2m",
                        "relative_humidity_2m",
                        "apparent_temperature",
                        "precipitation",
                        "weather_code",
                        "wind_speed_10m"
                    ],
                    "daily": [
                        "weather_code",
                        "temperature_2m_max",
                        "temperature_2m_min",
                        "precipitation_probability_max"
                    ],
                    "timezone": "Africa/Nairobi",
                    "forecast_days": 5
                },
                timeout=15
            )

            response.raise_for_status()

            weather_data = response.json()

            weather_data["location_name"] = location_name
            weather_data["farm_name"] = farm_name

            return Response(weather_data)

        except requests.RequestException:
            return Response(
                {
                    "error": "Unable to retrieve weather information. Please try again."
                },
                status=503
            )
