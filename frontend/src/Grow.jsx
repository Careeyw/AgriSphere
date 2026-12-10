
import { useEffect, useState } from 'react'
import API from './api'
import {
  Sprout,
  Plus,
  MapPin,
  Ruler,
  Trash2,
  RefreshCw,
  ArrowLeft,
  Leaf
} from 'lucide-react'

function Grow({ onBack, onManageCrops }) {
  const [farms, setFarms] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)

  const [form, setForm] = useState({
    name: '',
    location: '',
    size_in_acres: '',
    description: ''
  })

  const loadFarms = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await API.get('grow/farms/')
      const data = response.data

      setFarms(
        Array.isArray(data) ? data : data.results || []
      )
    } catch (err) {
      console.error(err)
      setError('Unable to load farms. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFarms()
  }, [])

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await API.post('grow/farms/', {
        ...form,
        size_in_acres: Number(form.size_in_acres)
      })

      setSuccess('Farm registered successfully!')

      setForm({
        name: '',
        location: '',
        size_in_acres: '',
        description: ''
      })

      setShowForm(false)
      await loadFarms()

    } catch (err) {
      console.error(err)
      const data = err.response?.data

      setError(
        data
          ? JSON.stringify(data)
          : 'Unable to register farm. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this farm? Its associated crops may also be deleted.'
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await API.delete(`grow/farms/${id}/`)
      setSuccess('Farm deleted successfully!')
      await loadFarms()
    } catch (err) {
      console.error(err)
      setError('Unable to delete this farm.')
    }
  }

  return (
    <div className="min-h-screen bg-transparent p-5 md:p-8">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 mb-8">

          <div className="flex items-center gap-3">
            {onBack && (
              <button
                onClick={onBack}
                className="p-3 bg-white rounded-xl shadow-sm hover:bg-green-50"
              >
                <ArrowLeft size={20} />
              </button>
            )}

            <div className="p-3 bg-green-100 text-green-700 rounded-xl">
              <Sprout size={27} />
            </div>

            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
                AgriSphere Grow
              </h1>
              <p className="text-sm text-gray-500">
                Manage your farms and crop activities
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={onManageCrops}
              className="flex items-center gap-2 bg-blue-700 text-white px-5 py-3 rounded-xl hover:bg-blue-800"
            >
              <Leaf size={19} />
              Manage Crops
            </button>

            <button
              onClick={() => setShowForm(!showForm)}
              className="flex items-center gap-2 bg-green-700 text-white px-5 py-3 rounded-xl hover:bg-green-800"
            >
              <Plus size={19} />
              Register Farm
            </button>
          </div>

        </header>

        {/* Messages */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-5 break-words">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl mb-5">
            {success}
          </div>
        )}

        {/* Farm registration form */}
        {showForm && (
          <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-8">

            <h2 className="text-xl font-bold text-gray-800 mb-5">
              Register a New Farm
            </h2>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Farm Name
                </label>

                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. My Vegetable Farm"
                  required
                  className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Farm Location
                </label>

                <input
                  type="text"
                  name="location"
                  value={form.location}
                  onChange={handleChange}
                  placeholder="e.g. Kikuyu, Kiambu"
                  required
                  className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Farm Size (Acres)
                </label>

                <input
                  type="number"
                  name="size_in_acres"
                  value={form.size_in_acres}
                  onChange={handleChange}
                  min="0.01"
                  step="0.01"
                  placeholder="e.g. 2.5"
                  required
                  className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>

                <input
                  type="text"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe your farm"
                  className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>

              <div className="md:col-span-2 flex gap-3">

                <button
                  type="submit"
                  disabled={saving}
                  className="bg-green-700 text-white px-6 py-3 rounded-xl hover:bg-green-800 disabled:opacity-50"
                >
                  {saving ? 'Registering...' : 'Save Farm'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="bg-gray-100 text-gray-700 px-6 py-3 rounded-xl hover:bg-gray-200"
                >
                  Cancel
                </button>

              </div>

            </form>
          </section>
        )}

        {/* Farm summary */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-8">

          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <p className="text-sm text-gray-500 mb-2">
              Registered Farms
            </p>

            <h2 className="text-3xl font-bold text-green-700">
              {loading ? '...' : farms.length}
            </h2>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <p className="text-sm text-gray-500 mb-2">
              Total Farm Area
            </p>

            <h2 className="text-3xl font-bold text-green-700">
              {loading
                ? '...'
                : farms.reduce(
                    (total, farm) => total + Number(farm.size_in_acres || 0),
                    0
                  ).toFixed(2)
              } acres
            </h2>
          </div>

        </section>

        {/* Registered farms */}
        <section>

          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-xl font-bold text-gray-800">
                My Registered Farms
              </h2>

              <p className="text-sm text-gray-500">
                Your farms stored in AgriSphere
              </p>
            </div>

            <button
              onClick={loadFarms}
              className="p-3 bg-white rounded-xl shadow-sm text-green-700 hover:bg-green-50"
              title="Refresh farms"
            >
              <RefreshCw size={19} />
            </button>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl p-10 text-center text-gray-500">
              Loading your farms...
            </div>
          ) : farms.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-gray-100">
              <Sprout size={40} className="mx-auto text-green-600 mb-4" />

              <h3 className="font-bold text-gray-800 mb-2">
                No farms registered yet
              </h3>

              <p className="text-sm text-gray-500">
                Register your first farm to start managing your agricultural activities.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">

              {farms.map((farm) => (
                <div
                  key={farm.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
                >

                  <img
                    src={farm.name.toLowerCase().includes('ondiri')
                      ? '/images/agrisphere-hero.jpg'
                      : '/images/vegetable-farm.jpg'}
                    alt={`Farm landscape for ${farm.name}`}
                    className="w-full h-40 object-cover"
                  />

                  <div className="p-6">

                    <div className="flex items-start justify-between mb-5">

                      <div className="p-3 bg-green-100 text-green-700 rounded-xl">
                        <Sprout size={25} />
                      </div>

                      <button
                        onClick={() => handleDelete(farm.id)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                        title="Delete farm"
                      >
                        <Trash2 size={19} />
                      </button>

                    </div>

                    <h3 className="text-lg font-bold text-gray-800 mb-3">
                      {farm.name}
                    </h3>

                    <p className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                      <MapPin size={16} />
                      {farm.location}
                    </p>

                    <p className="flex items-center gap-2 text-sm text-gray-500 mb-4">
                      <Ruler size={16} />
                      {farm.size_in_acres} acres
                    </p>

                    {farm.description && (
                      <p className="text-sm text-gray-500 border-t pt-3">
                        {farm.description}
                      </p>
                    )}

                    <div className="mt-5 pt-4 border-t border-gray-100">
                      <span className="text-xs font-medium bg-green-50 text-green-700 px-3 py-2 rounded-full">
                        Registered Farm
                      </span>
                    </div>

                  </div>
                </div>
              ))}

            </div>
          )}

        </section>

      </div>
    </div>
  )
}

export default Grow
