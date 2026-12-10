
import { useState, useEffect } from 'react'

import Auth from './Auth'
import API from './api'
import AppLayout from './AppLayout'

import Grow from './Grow'
import Crops from './Crops'
import Dairy from './Dairy'
import Market from './Market'
import Weather from "./weather";

import {
  Sprout,
  Milk,
  ShoppingBasket,
  TrendingUp,
  CloudSun,
  MapPin,
  ArrowUpRight,
  Leaf,
  Package,
  Users,
  RefreshCw
} from 'lucide-react'

// Default dashboard statistics
const emptyStats = {
  farms: 0,
  animals: 0,
  listings: 0,
  orders: 0
}

// Safely count API records
const getRecordCount = (data) => {
  if (Array.isArray(data)) return data.length
  if (Array.isArray(data?.results)) return data.results.length
  return 0
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    Boolean(localStorage.getItem('access_token'))
  )

  const [activePage, setActivePage] = useState('dashboard')
  const [user, setUser] = useState(null)

  const [profileLoading, setProfileLoading] = useState(true)
  const [profileError, setProfileError] = useState('')

  const [stats, setStats] = useState(emptyStats)
  const [statsLoading, setStatsLoading] = useState(true)
  // Load profile and role-specific dashboard statistics
  useEffect(() => {
    if (!isAuthenticated) {
      setProfileLoading(false)
      setStatsLoading(false)
      return
    }

    let cancelled = false

    const loadDashboard = async () => {
      setProfileLoading(true)
      setStatsLoading(true)
      setProfileError('')

      try {
        const profileResponse = await API.get('accounts/profile/')
        const profile = profileResponse.data

        if (cancelled) return

        setUser(profile)
        setProfileLoading(false)

        const role = profile.role?.toUpperCase()

        let requests = []

        if (role === 'FARMER') {
          requests = [
            API.get('grow/farms/'),
            API.get('dairy/animals/'),
            API.get('market/my-listings/'),
            API.get('market/farmer-orders/')
          ]
        } else if (role === 'BUYER') {
          requests = [
            API.get('market/listings/'),
            API.get('market/orders/')
          ]
        }

        if (requests.length === 0) {
          setStats(emptyStats)
          return
        }

        const results = await Promise.allSettled(requests)

        if (cancelled) return

        const values = results.map((result) =>
          result.status === 'fulfilled'
            ? getRecordCount(result.value.data)
            : 0
        )

        if (role === 'FARMER') {
          setStats({
            farms: values[0],
            animals: values[1],
            listings: values[2],
            orders: values[3]
          })
        } else if (role === 'BUYER') {
          setStats({
            ...emptyStats,
            listings: values[0],
            orders: values[1]
          })
        }

        if (results.some((result) => result.status === 'rejected')) {
          setProfileError(
            'Some dashboard statistics could not be loaded. You can still use the modules.'
          )
        }
      } catch (error) {
        console.error('Dashboard loading error:', error)

        if (!cancelled) {
          setProfileError(
            error.response?.status === 401
              ? 'Your session has expired. Please log in again.'
              : 'Unable to load your profile. Check that your backend is running.'
          )
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false)
          setStatsLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')

    setUser(null)
    setStats(emptyStats)
    setActivePage('dashboard')
    setProfileError('')
    setIsAuthenticated(false)
    setProfileLoading(false)
    setStatsLoading(false)
  }

  // Login screen
  if (!isAuthenticated) {
    return (
      <Auth
        onLogin={() => {
          setProfileLoading(true)
          setStatsLoading(true)
          setIsAuthenticated(true)
        }}
      />
    )
  }

  const role = user?.role?.toUpperCase()
  const isFarmer = role === 'FARMER'
  const isBuyer = role === 'BUYER'
  const isCooperative = role === 'COOPERATIVE'

  const initials = user?.username
    ? user.username.substring(0, 2).toUpperCase()
    : 'AG'

  // Dashboard statistics
  const dashboardStats = isFarmer
    ? [
      {
        label: 'Registered Farms',
        value: stats.farms,
        icon: Sprout,
        color: 'bg-green-50 text-green-700'
      },
      {
        label: 'Dairy Animals',
        value: stats.animals,
        icon: Milk,
        color: 'bg-amber-50 text-amber-800'
      },
      {
        label: 'Produce Listings',
        value: stats.listings,
        icon: ShoppingBasket,
        color: 'bg-orange-50 text-orange-700'
      },
      {
        label: 'Market Orders',
        value: stats.orders,
        icon: TrendingUp,
        color: 'bg-purple-50 text-purple-700'
      }
    ]
    : isBuyer
      ? [
        {
          label: 'Available Listings',
          value: stats.listings,
          icon: ShoppingBasket,
          color: 'bg-green-50 text-green-700'
        },
        {
          label: 'My Orders',
          value: stats.orders,
          icon: Package,
          color: 'bg-amber-50 text-amber-800'
        }
      ]
      : []

  // Platform modules
  const modules = isFarmer
    ? [
      {
        title: 'AgriSphere Grow',
        description: 'Register farms, manage crops and monitor farming activities.',
        icon: Sprout,
        color: 'bg-green-100 text-green-800',
        image: '/images/vegetable-farm.jpg',
        imageAlt: 'Green vegetable farm',
        label: 'CROP MANAGEMENT',
        link: 'Manage your farms',
        page: 'grow'
      },
      {
        title: 'AgriSphere Dairy',
        description: 'Manage livestock, milk production and dairy records.',
        icon: Milk,
        color: 'bg-amber-100 text-amber-800',
        image: '/images/dairy-cows.jpg',
        imageAlt: 'Dairy cows grazing',
        label: 'LIVESTOCK MANAGEMENT',
        link: 'Manage dairy records',
        page: 'dairy'
      },
      {
        title: 'AgriSphere Market',
        description: 'List agricultural produce and manage customer orders.',
        icon: ShoppingBasket,
        color: 'bg-orange-100 text-orange-800',
        image: '/images/vegetable-farm.jpg',
        imageAlt: 'Fresh farm vegetables',
        label: 'AGRICULTURAL MARKET',
        link: 'Manage marketplace',
        page: 'market'
      }
    ]
    : [
      {
        title: 'AgriSphere Market',
        description: 'Discover fresh produce and connect directly with farmers.',
        icon: ShoppingBasket,
        color: 'bg-green-100 text-green-800',
        image: '/images/vegetable-farm.jpg',
        imageAlt: 'Fresh agricultural produce',
        label: 'FRESH FARM PRODUCE',
        link: 'Explore marketplace',
        page: 'market'
      }
    ]

  // Page navigation
  let pageContent

  if (activePage === 'grow' && isFarmer) {
    pageContent = (
      <Grow
        onBack={() => setActivePage('dashboard')}
        onManageCrops={() => setActivePage('crops')}
      />
    )
  } else if (activePage === 'crops' && isFarmer) {
    pageContent = (
      <Crops onBack={() => setActivePage('grow')} />
    )
  } else if (activePage === 'dairy' && (isFarmer || isCooperative)) {
    pageContent = (
      <Dairy
        user={user}
        onBack={() => setActivePage('dashboard')}
      />
    )
  } else if (activePage === 'market') {
    pageContent = (
      <Market
        user={user}
        onBack={() => setActivePage('dashboard')}
      />
    )
  } else if (activePage === 'weather' && isFarmer) {
    pageContent = <Weather />
  } else if (activePage === 'about') {
    pageContent = (
      <section className="max-w-5xl mx-auto py-6 md:py-12">
        <div className="flex items-center gap-2 text-green-800 mb-5">
          <Leaf size={24} />
          <p className="text-xs font-bold uppercase tracking-widest">
            About AgriSphere
          </p>
        </div>

        <h1 className="text-3xl md:text-4xl font-bold text-[#263d2d] mb-4">
          Growing stronger agricultural communities.
        </h1>

        <p className="text-slate-600 leading-relaxed max-w-3xl">
          AgriSphere brings farm management, crop and dairy records, local
          weather information, and an agricultural marketplace together in one
          place. It helps farmers manage their work and connect with buyers and
          cooperatives.
        </p>

        <div className="grid gap-8 sm:grid-cols-3 mt-10 border-t border-green-900/20 pt-8">
          {[
            ['Manage farms', 'Keep farm, crop and livestock records organized.'],
            ['Connect to markets', 'List agricultural produce and manage orders.'],
            ['Support communities', 'Help farmers, buyers and cooperatives work together.']
          ].map(([title, description]) => (
            <div key={title} className="border-l-2 border-green-700 pl-4">
              <h2 className="font-bold text-green-900 mb-2">{title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {description}
              </p>
            </div>
          ))}
        </div>

        <button
          onClick={() => setActivePage('dashboard')}
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-green-800 px-5 py-3 text-sm font-bold text-white hover:bg-green-900 transition"
        >
          Go to Home
          <ArrowUpRight size={17} />
        </button>
      </section>
    )
  } else {

    // MAIN DASHBOARD
    pageContent = (
      <div className="dashboard-shell">
        <div className="dashboard-floating-circles" aria-hidden="true">
          <span className="dashboard-circle dashboard-circle-one" />
          <span className="dashboard-circle dashboard-circle-two" />
          <span className="dashboard-circle dashboard-circle-three" />
          <span className="dashboard-circle dashboard-circle-four" />
          <span className="dashboard-circle dashboard-circle-five" />
        </div>
        <div className="relative z-10 space-y-6">

        {/* Dashboard heading */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-green-700 mb-2">
              Your agricultural workspace
            </p>

            <h1 className="text-2xl md:text-3xl font-bold text-[#263d2d]">
              Dashboard Overview
            </h1>

            <p className="text-sm text-slate-500 mt-1">
              Welcome to your AgriSphere workspace.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white border border-[#e2eadf] rounded-2xl px-4 py-3 shadow-sm">

            <div className="w-11 h-11 rounded-full bg-green-800 text-white flex items-center justify-center font-bold text-sm">
              {initials}
            </div>

            <div>
              <p className="text-sm font-bold text-[#263d2d]">
                {profileLoading
                  ? 'Loading...'
                  : user?.username || 'AgriSphere User'}
              </p>

              <p className="text-xs text-green-700 font-medium">
                {user?.role || 'User'}
              </p>
            </div>

            </div>
        </header>

        {/* Error message */}
        {profileError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
            {profileError}
          </div>
        )}

        {/* HERO BANNER */}
        <section
          className="relative overflow-hidden rounded-3xl min-h-[190px] md:min-h-[220px] flex items-center shadow-md bg-cover bg-center"
          style={{
            backgroundImage: `
              linear-gradient(90deg, rgba(12,48,30,0.96), rgba(18,75,45,0.76), rgba(18,75,45,0.12)),
              url('/images/agrisphere-hero.jpg')
            `
          }}
        >

          <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full border border-white/20" />
          <div className="absolute -right-8 -bottom-32 w-80 h-80 rounded-full border border-white/10" />

          <div className="relative z-10 p-5 md:p-7 max-w-2xl text-white">

            <div className="inline-flex items-center gap-2 bg-white/15 border border-white/20 px-3 py-1.5 rounded-full mb-3">
              <Leaf size={16} className="text-green-200" />

              <span className="text-[10px] md:text-xs font-bold tracking-widest">
                SMART AGRICULTURE. CONNECTED FUTURES.
              </span>
            </div>

            <h2 className="text-2xl md:text-4xl font-bold leading-tight mb-3">
              {isFarmer
                ? 'Grow smarter. Farm better.'
                : isBuyer
                  ? 'Fresh produce. Better connections.'
                  : 'Growing stronger communities.'}
            </h2>

            <p className="text-sm md:text-base text-green-50 leading-relaxed max-w-xl mb-4">
              {isFarmer
                ? 'Manage your crops, livestock and dairy production while connecting with agricultural markets.'
                : isBuyer
                  ? 'Discover fresh agricultural produce, connect with farmers and manage your purchases.'
                  : 'Connect with farmers and strengthen agricultural and dairy communities through AgriSphere.'}
            </p>

            <button
              onClick={() =>
                setActivePage(isFarmer ? 'grow' : 'market')
              }
              className="inline-flex items-center gap-2 bg-white text-green-900 px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-green-100 hover:scale-105 transition-all duration-300 shadow-md"
            >
              {isFarmer
                ? 'Explore Your Farm'
                : 'Explore Marketplace'}

              <ArrowUpRight size={18} />
            </button>

          </div>
        </section>

        {/* STATISTICS */}
        {dashboardStats.length > 0 && (
          <section>

            <div className="flex items-center justify-between mb-4">

              <div>
                <h2 className="text-lg font-bold text-[#263d2d]">
                  {isFarmer
                    ? 'Agricultural Overview'
                    : 'Marketplace Overview'}
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  Your latest platform records.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-green-700 font-medium">
                <RefreshCw size={13} />
                Live records
              </div>

            </div>

            <div className={`grid grid-cols-2 ${isFarmer ? 'xl:grid-cols-4' : 'xl:grid-cols-2'} gap-3 md:gap-4`}>

              {dashboardStats.map((stat) => {
                const Icon = stat.icon

                return (
                  <div
                    key={stat.label}
                    className="bg-white rounded-2xl p-4 border border-[#e3eadf] shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 min-w-0"
                  >

                    <div className="flex items-center justify-between gap-2 mb-3">

                      <p className="text-xs md:text-sm font-medium text-slate-500">
                        {stat.label}
                      </p>

                      <div className={`w-9 h-9 md:w-10 md:h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.color}`}>
                        <Icon size={19} />
                      </div>

                    </div>

                    <h3 className="text-2xl md:text-3xl font-bold text-[#263d2d]">
                      {statsLoading ? '...' : stat.value}
                    </h3>

                    <p className="text-[10px] text-slate-400 mt-1">
                      Database records
                    </p>

                  </div>
                )
              })}

            </div>
          </section>
        )}

        {/* PLATFORM MODULES */}
        <section>

          <div className="mb-4">
            <h2 className="text-lg font-bold text-[#263d2d]">
              Explore AgriSphere
            </h2>

            <p className="text-xs text-slate-500 mt-1">
              Access your agricultural management tools.
            </p>
          </div>

          <div className={`grid grid-cols-1 md:grid-cols-2 ${isFarmer ? 'xl:grid-cols-3' : 'xl:grid-cols-2'} gap-4`}>

            {modules.map((module) => {
              const Icon = module.icon

              return (
                <div
                  key={module.title}
                  className="bg-white rounded-2xl border border-[#e3eadf] shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col"
                >

                  {/* Module photograph */}
                  <div className="relative h-28 md:h-32 overflow-hidden bg-green-100">

                    <img
                      src={module.image}
                      alt={module.imageAlt}
                      className="w-full h-full object-cover hover:scale-110 transition-transform duration-500"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />

                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />

                    <span className="absolute bottom-3 left-4 text-white text-[10px] font-bold tracking-widest">
                      {module.label}
                    </span>

                  </div>

                  <div className="p-4 flex flex-col flex-1">

                    <div className="flex items-center justify-between gap-3">

                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${module.color}`}>
                        <Icon size={21} />
                      </div>

                      <button
                        onClick={() => setActivePage(module.page)}
                        aria-label={module.link}
                        className="w-9 h-9 rounded-full bg-green-50 text-green-800 flex items-center justify-center hover:bg-green-800 hover:text-white transition"
                      >
                        <ArrowUpRight size={18} />
                      </button>

                    </div>

                    <h3 className="font-bold text-base text-[#263d2d] mt-3 mb-1">
                      {module.title}
                    </h3>

                    <p className="text-slate-500 text-xs leading-relaxed mb-4">
                      {module.description}
                    </p>

                    <button
                      onClick={() => setActivePage(module.page)}
                      className="mt-auto pt-2 text-left inline-flex items-center gap-2 text-green-800 font-bold text-xs hover:text-green-950 transition"
                    >
                      {module.link}
                      <ArrowUpRight size={15} />
                    </button>

                  </div>
                </div>
              )
            })}

          </div>
        </section>

        {/* FARMER WEATHER AND MARKET */}
        {isFarmer && (
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">

            {/* Weather */}
            <div className="bg-white rounded-2xl p-4 md:p-5 border border-[#e3eadf] shadow-sm min-w-0">

              <div className="flex items-center gap-3 mb-4">

                <div className="w-10 h-10 flex items-center justify-center bg-sky-50 text-sky-700 rounded-xl">
                  <CloudSun size={21} />
                </div>

                <div>
                  <h3 className="font-bold text-[#263d2d] text-sm">
                    Weather Intelligence
                  </h3>

                  <p className="text-xs text-slate-500">
                    Agricultural weather updates
                  </p>
                </div>

              </div>

              <Weather />

              <button
                onClick={() => setActivePage('weather')}
                className="mt-3 inline-flex items-center gap-2 text-green-800 font-bold text-xs hover:text-green-950"
              >
                View Weather Details
                <ArrowUpRight size={15} />
              </button>

            </div>

            {/* Market Intelligence */}
            <div className="bg-[#f5f8f1] rounded-2xl p-4 md:p-5 border border-[#e0e9d9] shadow-sm">

              <div className="flex items-center gap-3 mb-3">

                <div className="w-10 h-10 flex items-center justify-center bg-[#eee1d3] text-[#94613c] rounded-xl">
                  <MapPin size={21} />
                </div>

                <div>
                  <h3 className="font-bold text-[#263d2d] text-sm">
                    Market Intelligence
                  </h3>

                  <p className="text-xs text-slate-500">
                    Your agricultural marketplace
                  </p>
                </div>

              </div>

              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Connect with buyers, list your farm produce and manage customer orders from one place.
              </p>

              <button
                onClick={() => setActivePage('market')}
                className="inline-flex items-center gap-2 bg-green-800 hover:bg-green-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition"
              >
                Open Marketplace
                <ArrowUpRight size={15} />
              </button>

            </div>
          </section>
        )}

        {/* BUYER INFORMATION */}
        {isBuyer && (
          <section className="relative overflow-hidden bg-[#f5f8f1] rounded-2xl p-5 border border-[#e0e9d9]">

            <div className="flex items-center gap-3 mb-3">

              <div className="w-10 h-10 flex items-center justify-center bg-green-100 text-green-800 rounded-xl">
                <ShoppingBasket size={21} />
              </div>

              <div>
                <h3 className="font-bold text-[#263d2d] text-sm">
                  Agricultural Marketplace
                </h3>

                <p className="text-xs text-slate-500">
                  Fresh produce directly from farmers
                </p>
              </div>

            </div>

            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              Browse fresh produce, place orders and track your M-Pesa payment status.
            </p>

            <button
              onClick={() => setActivePage('market')}
              className="inline-flex items-center gap-2 bg-green-800 hover:bg-green-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition"
            >
              Open Marketplace
              <ArrowUpRight size={15} />
            </button>

          </section>
        )}

        {/* COOPERATIVE INFORMATION */}
        {isCooperative && (
          <section className="bg-white rounded-2xl overflow-hidden border border-[#e3eadf] shadow-sm">

            <div className="grid grid-cols-1 md:grid-cols-2">

              <div className="p-6 md:p-8 flex flex-col justify-center">

                <div className="w-11 h-11 flex items-center justify-center bg-amber-100 text-amber-800 rounded-xl mb-4">
                  <Users size={23} />
                </div>

                <h3 className="font-bold text-xl text-[#263d2d] mb-2">
                  Dairy Cooperative Workspace
                </h3>

                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  Access dairy-related farmer information and strengthen connections with the farming community.
                </p>

                <button
                  onClick={() => setActivePage('dairy')}
                  className="inline-flex items-center gap-2 bg-green-800 hover:bg-green-900 text-white px-5 py-3 rounded-xl text-sm font-bold transition w-fit"
                >
                  Open Dairy Dashboard
                  <ArrowUpRight size={17} />
                </button>

              </div>

              <div className="h-48 md:h-full min-h-[200px] bg-amber-50">

                <img
                  src="/images/dairy-cows.jpg"
                  alt="Dairy cows on a green farm"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />

              </div>

            </div>
          </section>
        )}

        {/* FOOTER MESSAGE */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 py-3 border-t border-[#e3eadf]">

          <div className="flex items-center gap-2 text-green-800">
            <Sprout size={16} />

            <span className="text-sm font-bold">
              AgriSphere
            </span>
          </div>

          <p className="text-sm text-slate-600 text-center">
            Empowering farmers. Connecting markets. Growing communities.
          </p>

          <span className="text-xs text-[#94613c] font-medium">
            Smart Agriculture
          </span>

        </div>

        </div>
      </div>
    )
  }

  // Shared layout and navigation
  return (
    <AppLayout
      user={user}
      activePage={activePage}
      onNavigate={setActivePage}
      onLogout={handleLogout}
    >
      {pageContent}
    </AppLayout>
  )
}

export default App
