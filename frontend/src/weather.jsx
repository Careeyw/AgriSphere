
import { useEffect, useState } from 'react'
import API from './api'
import {
  CloudSun,
  Droplets,
  Wind,
  Thermometer,
  CloudRain,
  RefreshCw,
  AlertCircle,
  Sprout,
  MapPin,
  CalendarDays,
  Leaf
} from 'lucide-react'

export default function Weather() {
  const [weather, setWeather] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadWeather = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await API.get('weather/')
      setWeather(response.data)
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Unable to load weather information. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadWeather()
  }, [])

  const weatherDescriptions = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Foggy',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    71: 'Slight snowfall',
    73: 'Moderate snowfall',
    75: 'Heavy snowfall',
    80: 'Rain showers',
    81: 'Moderate rain showers',
    82: 'Heavy rain showers',
    95: 'Thunderstorm'
  }

  const getFarmingAdvice = (rainProbability, weatherCode) => {
    if (weatherCode >= 95) {
      return {
        title: 'Thunderstorm expected',
        message: 'Protect livestock, secure farm equipment and avoid working in exposed fields during thunderstorms.'
      }
    }

    if (rainProbability >= 80) {
      return {
        title: 'High chance of rainfall',
        message: 'Consider postponing irrigation. Check field drainage and avoid harvesting crops that need dry conditions.'
      }
    }

    if (rainProbability >= 50) {
      return {
        title: 'Possible rainfall',
        message: 'Monitor weather conditions, prepare for rainfall and inspect drainage around your crops.'
      }
    }

    return {
      title: 'Low chance of rainfall',
      message: 'Check soil moisture before irrigation. Continue monitoring your crops for signs of water stress.'
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-gray-500">
        <RefreshCw className="animate-spin mx-auto mb-3" size={28} />
        Loading farm weather...
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 text-red-600 p-5 rounded-xl">
        <AlertCircle className="inline mr-2" />
        {error}
        <button onClick={loadWeather} className="ml-3 underline">
          Retry
        </button>
      </div>
    )
  }

  if (!weather?.current || !weather?.daily) return null

  const current = weather.current
  const daily = weather.daily

  const todayRain = daily.precipitation_probability_max?.[0] ?? 0

  const advice = getFarmingAdvice(
    todayRain,
    current.weather_code
  )

  const details = [
    {
      label: 'Humidity',
      value: `${current.relative_humidity_2m}%`,
      icon: Droplets
    },
    {
      label: 'Wind Speed',
      value: `${current.wind_speed_10m} km/h`,
      icon: Wind
    },
    {
      label: 'Feels Like',
      value: `${current.apparent_temperature}°C`,
      icon: Thermometer
    },
    {
      label: 'Rainfall',
      value: `${current.precipitation} mm`,
      icon: CloudRain
    }
  ]

  return (
    <div className="space-y-6" id="weather-section">

      {/* Farm Location */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-green-700">
            <Sprout size={20} />
            <span className="font-semibold">Farm Weather</span>
          </div>

          <h2 className="text-xl font-bold text-gray-800 mt-1">
            {weather.farm_name || 'General Weather'}
          </h2>

          <p className="text-gray-500 text-sm flex items-center gap-1 mt-1">
            <MapPin size={15} />
            {weather.location_name || 'Nairobi, Kenya'}
          </p>
        </div>

        <button
          onClick={loadWeather}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-800 text-sm font-medium"
        >
          <RefreshCw size={17} />
          Refresh Weather
        </button>
      </div>

      {/* Current Weather */}
      <div className="bg-gradient-to-r from-sky-600 to-blue-500 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-blue-100">Current Weather</p>

            <h3 className="text-2xl font-bold mt-1">
              {weather.location_name || 'Nairobi, Kenya'}
            </h3>

            <p className="text-blue-100 mt-1">
              {weatherDescriptions[current.weather_code] || 'Weather conditions'}
            </p>
          </div>

          <CloudSun size={55} />
        </div>

        <div className="mt-6 flex items-center gap-4">
          <h1 className="text-5xl font-bold">
            {current.temperature_2m}°C
          </h1>

          <p className="text-blue-100">Current temperature</p>
        </div>
      </div>

      {/* Weather Details */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {details.map((item) => {
          const Icon = item.icon

          return (
            <div
              key={item.label}
              className="bg-white rounded-xl p-4 shadow-sm border"
            >
              <Icon className="text-blue-600 mb-3" size={24} />

              <p className="text-gray-500 text-sm">
                {item.label}
              </p>

              <p className="font-bold text-lg text-gray-800">
                {item.value}
              </p>
            </div>
          )
        })}
      </div>

      {/* Farming Advisory */}
      <div className="bg-green-50 border border-green-200 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Leaf className="text-green-700" size={23} />

          <h3 className="font-bold text-green-800">
            Smart Farming Advisory
          </h3>
        </div>

        <h4 className="font-semibold text-green-900 mb-1">
          {advice.title}
        </h4>

        <p className="text-sm text-green-800">
          {advice.message}
        </p>

        <div className="mt-4 flex items-center gap-2 text-sm text-green-800">
          <CloudRain size={18} />
          Today's rain probability: <strong>{todayRain}%</strong>
        </div>
      </div>

      {/* Five Day Forecast */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border">
        <div className="flex items-center gap-2 mb-5">
          <CalendarDays className="text-blue-600" size={22} />

          <h3 className="font-bold text-lg text-gray-800">
            5-Day Farm Forecast
          </h3>
        </div>

        <div className="space-y-4">
          {daily.time.map((date, index) => (
            <div
              key={date}
              className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 border-b pb-3 last:border-0"
            >
              <p className="text-sm text-gray-600 w-24">
                {new Date(`${date}T00:00:00`).toLocaleDateString(
                  'en-KE',
                  {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short'
                  }
                )}
              </p>

              <p className="text-sm text-gray-700 flex-1">
                {weatherDescriptions[daily.weather_code[index]] || 'Weather'}
              </p>

              <p className="font-semibold text-gray-800">
                {daily.temperature_2m_max[index]}° / {daily.temperature_2m_min[index]}°
              </p>

              <p className="text-blue-600 text-sm">
                {daily.precipitation_probability_max[index]}% rain
              </p>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}
