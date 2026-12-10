
import { useCallback, useEffect, useState } from 'react'
import API from './api'
import {
  Milk, Plus, RefreshCw, ArrowLeft, Trash2,
  PawPrint, Droplets, Truck, Users, CheckCircle,
  AlertCircle, Activity, Pencil
} from 'lucide-react'

function getRecords(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  return []
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-KE', {
    maximumFractionDigits: 2,
  })
}

function createDeliveryForm(farmer = '') {
  return {
    farmer,
    delivery_date: new Date().toISOString().slice(0, 10),
    quantity_litres: '',
    accepted_litres: '',
    rejected_litres: '',
    price_per_litre: '',
    status: 'PENDING',
    cooperative_name: '',
  }
}

function StatCard({ title, value, subtitle, icon: Icon, color }) {
  const colors = {
    green: 'bg-green-50 text-green-700',
    blue: 'bg-blue-50 text-blue-700',
    amber: 'bg-amber-50 text-amber-700',
    purple: 'bg-purple-50 text-purple-700',
  }

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className={`rounded-xl p-3 ${colors[color] || colors.green}`}>
          <Icon size={22} />
        </div>
      </div>

      <p className="mt-4 text-sm text-slate-500">{title}</p>
      <h2 className="mt-1 text-2xl font-bold text-slate-800">
        {value}
      </h2>

      {subtitle && (
        <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
      )}
    </div>
  )
}

function Dairy({ user, onBack }) {
  const role = user?.role?.toUpperCase()
  const isCooperative = role === 'COOPERATIVE'

  const [activeTab, setActiveTab] = useState(
    isCooperative ? 'overview' : 'animals'
  )

  const [animals, setAnimals] = useState([])
  const [production, setProduction] = useState([])
  const [deliveries, setDeliveries] = useState([])
  const [payouts, setPayouts] = useState([])
  const [dashboard, setDashboard] = useState(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [animalForm, setAnimalForm] = useState({
    name: '',
    animal_type: 'COW',
    breed: '',
    date_of_birth: '',
    tag_number: '',
  })

  const [productionForm, setProductionForm] = useState({
    animal: '',
    production_date: new Date().toISOString().slice(0, 10),
    morning_litres: '',
    evening_litres: '',
    notes: '',
  })

  const [deliveryForm, setDeliveryForm] = useState(() => createDeliveryForm())
  const [editingDeliveryId, setEditingDeliveryId] = useState(null)

  // =====================================================
  // LOAD DAIRY DATA
  // =====================================================

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      if (isCooperative) {
        const [
          dashboardResponse,
          animalResponse,
          productionResponse,
          deliveryResponse,
          payoutResponse,
        ] = await Promise.all([
          API.get('dairy/cooperative-dashboard/'),
          API.get('dairy/animals/'),
          API.get('dairy/production/'),
          API.get('dairy/deliveries/'),
          API.get('dairy/payouts/'),
        ])

        const memberFarmers = dashboardResponse.data.farmers || []
        setDashboard(dashboardResponse.data)
        setAnimals(getRecords(animalResponse.data))
        setProduction(getRecords(productionResponse.data))
        setDeliveries(getRecords(deliveryResponse.data))
        setPayouts(getRecords(payoutResponse.data))
        setDeliveryForm(previous => ({
          ...previous,
          farmer: memberFarmers.some(
            farmer => String(farmer.farmer_id) === previous.farmer
          )
            ? previous.farmer
            : String(memberFarmers[0]?.farmer_id || ''),
        }))

      } else {
        const [
          animalResponse,
          productionResponse,
          deliveryResponse,
          payoutResponse,
        ] = await Promise.all([
          API.get('dairy/animals/'),
          API.get('dairy/production/'),
          API.get('dairy/deliveries/'),
          API.get('dairy/payouts/'),
        ])

        const animalData = getRecords(animalResponse.data)

        setAnimals(animalData)
        setProduction(getRecords(productionResponse.data))
        setDeliveries(getRecords(deliveryResponse.data))
        setPayouts(getRecords(payoutResponse.data))

        if (animalData.length > 0) {
          setProductionForm(previous => ({
            ...previous,
            animal: previous.animal || String(animalData[0].id),
          }))
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Unable to load dairy records. Please check your connection and login.'
      )
    } finally {
      setLoading(false)
    }
  }, [isCooperative])

  useEffect(() => {
    loadData()
  }, [loadData])

  // =====================================================
  // FARMER: REGISTER ANIMAL
  // =====================================================

  async function handleAnimalSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await API.post('dairy/animals/', animalForm)

      setSuccess('Animal registered successfully.')

      setAnimalForm({
        name: '',
        animal_type: 'COW',
        breed: '',
        date_of_birth: '',
        tag_number: '',
      })

      await loadData()
    } catch (err) {
      setError(JSON.stringify(
        err.response?.data || 'Could not register animal.'
      ))
    } finally {
      setSaving(false)
    }
  }

  // =====================================================
  // FARMER: RECORD MILK PRODUCTION
  // =====================================================

  async function handleProductionSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await API.post('dairy/production/', {
        ...productionForm,
        animal: Number(productionForm.animal),
        morning_litres: Number(productionForm.morning_litres),
        evening_litres: Number(productionForm.evening_litres),
      })

      setSuccess('Milk production recorded successfully.')

      setProductionForm(previous => ({
        ...previous,
        morning_litres: '',
        evening_litres: '',
        notes: '',
      }))

      await loadData()
    } catch (err) {
      setError(JSON.stringify(
        err.response?.data || 'Could not record production.'
      ))
    } finally {
      setSaving(false)
    }
  }

  // =====================================================
  // MANAGE MILK DELIVERIES
  // =====================================================

  async function handleDeliverySubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const payload = {
        ...deliveryForm,
        quantity_litres: Number(deliveryForm.quantity_litres),
        accepted_litres: Number(deliveryForm.accepted_litres),
        rejected_litres: Number(deliveryForm.rejected_litres),
        price_per_litre: Number(deliveryForm.price_per_litre),
      }

      if (isCooperative) {
        if (!deliveryForm.farmer) {
          setError('Select a member farmer before saving the delivery.')
          return
        }
        payload.farmer = Number(deliveryForm.farmer)
      } else {
        delete payload.farmer
      }

      if (editingDeliveryId) {
        await API.patch(
          `dairy/deliveries/${editingDeliveryId}/`,
          payload
        )
      } else {
        await API.post('dairy/deliveries/', payload)
      }

      setSuccess(
        editingDeliveryId
          ? 'Milk delivery updated successfully.'
          : 'Milk delivery recorded successfully.'
      )
      resetDeliveryForm()

      await loadData()
    } catch (err) {
      setError(JSON.stringify(
        err.response?.data || 'Could not record delivery.'
      ))
    } finally {
      setSaving(false)
    }
  }

  function resetDeliveryForm() {
    setEditingDeliveryId(null)
    setDeliveryForm(createDeliveryForm(
      isCooperative ? String(farmers[0]?.farmer_id || '') : ''
    ))
  }

  function editDelivery(delivery) {
    setError('')
    setSuccess('')
    setEditingDeliveryId(delivery.id)
    setDeliveryForm({
      farmer: String(delivery.farmer),
      delivery_date: delivery.delivery_date,
      quantity_litres: String(delivery.quantity_litres),
      accepted_litres: String(delivery.accepted_litres),
      rejected_litres: String(delivery.rejected_litres),
      price_per_litre: String(delivery.price_per_litre),
      status: delivery.status,
      cooperative_name: delivery.cooperative_name || '',
    })
  }

  async function deleteDelivery(id) {
    if (!window.confirm('Delete this milk delivery record?')) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await API.delete(`dairy/deliveries/${id}/`)
      if (editingDeliveryId === id) resetDeliveryForm()
      setSuccess('Milk delivery deleted.')
      await loadData()
    } catch (err) {
      setError(JSON.stringify(
        err.response?.data || 'Could not delete milk delivery.'
      ))
    } finally {
      setSaving(false)
    }
  }

  function getLatestPayout(deliveryId) {
    return payouts.find(
      payout => Number(payout.delivery_id) === Number(deliveryId)
    )
  }

  async function handleB2CPayout(delivery) {
    const amount = formatNumber(delivery.total_revenue)
    if (!window.confirm(
      `Send KSh ${amount} by M-Pesa B2C to ${farmerName(delivery.farmer)} (${delivery.farmer_phone})?`
    )) {
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await API.post(
        `dairy/deliveries/${delivery.id}/payouts/`,
        {}
      )

      setSuccess(
        response.data.result_description ||
        'Payout initiated; waiting for M-Pesa confirmation.'
      )
      await loadData()
    } catch (err) {
      setError(JSON.stringify(
        err.response?.data || 'Could not record delivery payment.'
      ))
    } finally {
      setSaving(false)
    }
  }

  // =====================================================
  // FARMER: DELETE ANIMAL
  // =====================================================

  async function deleteAnimal(id) {
    if (!window.confirm('Delete this animal record?')) return

    try {
      await API.delete(`dairy/animals/${id}/`)
      setSuccess('Animal record deleted.')
      await loadData()
    } catch (err) {
      setError(JSON.stringify(
        err.response?.data || 'Could not delete animal.'
      ))
    }
  }

  // =====================================================
  // CALCULATIONS
  // =====================================================

  const totalMilk = production.reduce(
    (sum, item) => sum + Number(item.total_litres || 0),
    0
  )

  const totalRevenue = deliveries.reduce(
    (sum, item) => sum + Number(item.total_revenue || 0),
    0
  )

  const summary = dashboard?.summary || {}

  const farmers = dashboard?.farmers || []

  const maxFarmerProduction = Math.max(
    ...farmers.map(farmer =>
      Number(farmer.milk_produced_litres || 0)
    ),
    1
  )

  const animalName = id =>
    animals.find(animal => animal.id === id)?.name || `Animal #${id}`

  const farmerName = id =>
    farmers.find(farmer => farmer.farmer_id === id)?.farmer_name ||
    `Farmer #${id}`

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-green-500'

  const labelClass =
    'mb-2 block text-sm font-medium text-slate-700'

  // =====================================================
  // HEADER
  // =====================================================

  return (
    <div className="min-h-screen bg-transparent p-4 md:p-8">
      <div className="mx-auto max-w-7xl">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="rounded-xl border bg-white p-3 hover:bg-slate-100"
            >
              <ArrowLeft size={20} />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <Milk className="text-green-600" />

                <h1 className="text-2xl font-bold text-slate-800">
                  {isCooperative
                    ? 'Cooperative Dairy Dashboard'
                    : 'AgriSphere Dairy'}
                </h1>
              </div>

              <p className="text-sm text-slate-500">
                {isCooperative
                  ? 'Monitor livestock, milk production and farmer deliveries'
                  : 'Manage livestock, milk production and deliveries'}
              </p>
            </div>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-medium hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-center gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        {/* =================================================
            COOPERATIVE DASHBOARD
        ================================================= */}

        {isCooperative ? (
          loading && !dashboard ? (
            <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
              Loading cooperative dairy information...
            </div>
          ) : (
            <>
              {/* SUMMARY CARDS */}

              <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

                <StatCard
                  title="Registered Farmers"
                  value={formatNumber(summary.total_farmers)}
                  subtitle="Farmers linked to this cooperative"
                  icon={Users}
                  color="purple"
                />

                <StatCard
                  title="Total Livestock"
                  value={formatNumber(summary.total_animals)}
                  subtitle={`${summary.total_cows || 0} cows · ${summary.total_goats || 0} goats`}
                  icon={PawPrint}
                  color="green"
                />

                <StatCard
                  title="Milk Produced"
                  value={`${formatNumber(summary.total_milk_produced_litres)} L`}
                  subtitle="Total recorded farmer production"
                  icon={Droplets}
                  color="blue"
                />

                <StatCard
                  title="Milk Delivered"
                  value={`${formatNumber(summary.total_milk_delivered_litres)} L`}
                  subtitle="Total delivered to cooperative"
                  icon={Truck}
                  color="amber"
                />
              </div>

              {/* ACCEPTED / REJECTED MILK */}

              <div className="mb-8 grid gap-4 sm:grid-cols-2">

                <StatCard
                  title="Accepted Milk"
                  value={`${formatNumber(summary.total_accepted_litres)} L`}
                  subtitle="Milk accepted by the cooperative"
                  icon={CheckCircle}
                  color="green"
                />

                <StatCard
                  title="Rejected Milk"
                  value={`${formatNumber(summary.total_rejected_litres)} L`}
                  subtitle="Milk rejected during delivery"
                  icon={AlertCircle}
                  color="amber"
                />
              </div>

              {/* COOPERATIVE TABS */}

              <div className="mb-6 flex flex-wrap gap-2">
                {[
                  ['overview', 'Overview'],
                  ['farmers', 'Farmer Contributions'],
                  ['livestock', 'Livestock'],
                  ['production', 'Milk Production'],
                  ['deliveries', 'Milk Deliveries'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setActiveTab(value)}
                    className={`rounded-xl px-4 py-3 text-sm font-semibold ${
                      activeTab === value
                        ? 'bg-green-600 text-white'
                        : 'bg-white text-slate-600 hover:bg-green-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* OVERVIEW */}

              {activeTab === 'overview' && (
                <div className="grid gap-6 lg:grid-cols-2">

                  <div className="rounded-2xl bg-white p-6 shadow-sm">
                    <div className="mb-5 flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-bold text-slate-800">
                          Farmer Contributions
                        </h2>
                        <p className="text-sm text-slate-500">
                          Milk production by farmer
                        </p>
                      </div>

                      <Activity className="text-green-600" />
                    </div>

                    {farmers.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No farmers have joined this cooperative yet.
                      </p>
                    ) : (
                      <div className="space-y-5">
                        {farmers.map(farmer => {
                          const amount = Number(
                            farmer.milk_produced_litres || 0
                          )

                          return (
                            <div key={farmer.farmer_id}>
                              <div className="mb-2 flex justify-between gap-3">
                                <span className="text-sm font-medium text-slate-700">
                                  {farmer.farmer_name}
                                </span>

                                <span className="text-sm font-bold text-green-700">
                                  {formatNumber(amount)} L
                                </span>
                              </div>

                              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-green-500"
                                  style={{
                                    width: `${Math.min(
                                      (amount / maxFarmerProduction) * 100,
                                      100
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-white p-6 shadow-sm">
                    <h2 className="mb-5 text-lg font-bold text-slate-800">
                      Livestock Overview
                    </h2>

                    <div className="mb-5 grid grid-cols-2 gap-4">
                      <div className="rounded-xl bg-green-50 p-5">
                        <PawPrint className="mb-3 text-green-700" />
                        <p className="text-sm text-slate-600">Cows</p>
                        <h3 className="text-3xl font-bold text-green-800">
                          {summary.total_cows || 0}
                        </h3>
                      </div>

                      <div className="rounded-xl bg-blue-50 p-5">
                        <PawPrint className="mb-3 text-blue-700" />
                        <p className="text-sm text-slate-600">Goats</p>
                        <h3 className="text-3xl font-bold text-blue-800">
                          {summary.total_goats || 0}
                        </h3>
                      </div>
                    </div>

                    <div className="rounded-xl border p-4">
                      <div className="flex justify-between">
                        <span className="text-sm text-slate-500">
                          Total livestock
                        </span>
                        <strong>
                          {summary.total_animals || 0}
                        </strong>
                      </div>

                      <div className="mt-3 flex justify-between">
                        <span className="text-sm text-slate-500">
                          Registered farmers
                        </span>
                        <strong>
                          {summary.total_farmers || 0}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* RECENT DELIVERIES */}

                  <div className="rounded-2xl bg-white p-6 shadow-sm lg:col-span-2">
                    <div className="mb-5 flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-bold text-slate-800">
                          Recent Milk Deliveries
                        </h2>
                        <p className="text-sm text-slate-500">
                          Latest farmer deliveries
                        </p>
                      </div>

                      <button
                        onClick={() => setActiveTab('deliveries')}
                        className="text-sm font-semibold text-green-700 hover:underline"
                      >
                        View all
                      </button>
                    </div>

                    {deliveries.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No milk deliveries recorded yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] text-left text-sm">
                          <thead>
                            <tr className="border-b text-slate-500">
                              <th className="p-3">Farmer</th>
                              <th className="p-3">Date</th>
                              <th className="p-3">Delivered</th>
                              <th className="p-3">Accepted</th>
                              <th className="p-3">Status</th>
                            </tr>
                          </thead>

                          <tbody>
                            {deliveries.slice(0, 5).map(item => (
                              <tr key={item.id} className="border-b last:border-0">
                                <td className="p-3 font-medium">
                                  {farmerName(item.farmer)}
                                </td>
                                <td className="p-3">{item.delivery_date}</td>
                                <td className="p-3">{item.quantity_litres} L</td>
                                <td className="p-3">{item.accepted_litres} L</td>
                                <td className="p-3">
                                  <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                                    {item.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* FARMER CONTRIBUTIONS */}

              {activeTab === 'farmers' && (
                <div className="rounded-2xl bg-white p-6 shadow-sm">
                  <h2 className="mb-2 text-lg font-bold">
                    Registered Farmers
                  </h2>

                  <p className="mb-5 text-sm text-slate-500">
                    Individual dairy performance of your cooperative members.
                  </p>

                  {farmers.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No registered farmers found.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[750px] text-left text-sm">
                        <thead>
                          <tr className="border-b text-slate-500">
                            <th className="p-3">Farmer</th>
                            <th className="p-3">Animals</th>
                            <th className="p-3">Milk Produced</th>
                            <th className="p-3">Milk Delivered</th>
                            <th className="p-3">Accepted</th>
                            <th className="p-3">Rejected</th>
                          </tr>
                        </thead>

                        <tbody>
                          {farmers.map(farmer => (
                            <tr key={farmer.farmer_id} className="border-b last:border-0">
                              <td className="p-3 font-semibold">
                                {farmer.farmer_name}
                              </td>
                              <td className="p-3">
                                {farmer.animal_count}
                                <span className="block text-xs text-slate-400">
                                  {farmer.cow_count} cows · {farmer.goat_count} goats
                                </span>
                              </td>
                              <td className="p-3 font-semibold text-green-700">
                                {formatNumber(farmer.milk_produced_litres)} L
                              </td>
                              <td className="p-3">
                                {formatNumber(farmer.milk_delivered_litres)} L
                              </td>
                              <td className="p-3 text-green-700">
                                {formatNumber(farmer.accepted_litres)} L
                              </td>
                              <td className="p-3 text-red-600">
                                {formatNumber(farmer.rejected_litres)} L
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* LIVESTOCK */}

              {activeTab === 'livestock' && (
                <div className="rounded-2xl bg-white p-6 shadow-sm">
                  <h2 className="mb-5 text-lg font-bold">
                    Members' Livestock Records
                  </h2>

                  {animals.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No livestock records found.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[650px] text-left text-sm">
                        <thead>
                          <tr className="border-b text-slate-500">
                            <th className="p-3">Animal</th>
                            <th className="p-3">Type</th>
                            <th className="p-3">Breed</th>
                            <th className="p-3">Tag Number</th>
                            <th className="p-3">Date of Birth</th>
                          </tr>
                        </thead>

                        <tbody>
                          {animals.map(animal => (
                            <tr key={animal.id} className="border-b last:border-0">
                              <td className="p-3 font-semibold">
                                {animal.name}
                              </td>
                              <td className="p-3">{animal.animal_type}</td>
                              <td className="p-3">{animal.breed || '-'}</td>
                              <td className="p-3">{animal.tag_number}</td>
                              <td className="p-3">{animal.date_of_birth || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* PRODUCTION */}

              {activeTab === 'production' && (
                <div className="rounded-2xl bg-white p-6 shadow-sm">
                  <h2 className="mb-5 text-lg font-bold">
                    Members' Milk Production Records
                  </h2>

                  {production.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No milk production records found.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[700px] text-left text-sm">
                        <thead>
                          <tr className="border-b text-slate-500">
                            <th className="p-3">Animal</th>
                            <th className="p-3">Farmer</th>
                            <th className="p-3">Date</th>
                            <th className="p-3">Morning</th>
                            <th className="p-3">Evening</th>
                            <th className="p-3">Total</th>
                          </tr>
                        </thead>

                        <tbody>
                          {production.map(item => {
                            const animal = animals.find(
                              a => a.id === item.animal
                            )

                            return (
                              <tr key={item.id} className="border-b last:border-0">
                                <td className="p-3 font-semibold">
                                  {animal?.name || `Animal #${item.animal}`}
                                </td>
                                <td className="p-3">
                                  {animal
                                    ? farmerName(animal.farmer)
                                    : '-'}
                                </td>
                                <td className="p-3">{item.production_date}</td>
                                <td className="p-3">{item.morning_litres} L</td>
                                <td className="p-3">{item.evening_litres} L</td>
                                <td className="p-3 font-bold text-green-700">
                                  {item.total_litres} L
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* DELIVERIES */}

              {activeTab === 'deliveries' && (
                <div className="grid gap-6 xl:grid-cols-3">
                  <form
                    onSubmit={handleDeliverySubmit}
                    className="rounded-2xl bg-white p-6 shadow-sm"
                  >
                    <h2 className="mb-5 text-lg font-bold">
                      {editingDeliveryId ? 'Edit Milk Delivery' : 'Add Milk Delivery'}
                    </h2>

                    <label className={labelClass}>Member Farmer</label>
                    <select
                      required
                      disabled={farmers.length === 0}
                      className={inputClass}
                      value={deliveryForm.farmer}
                      onChange={event => setDeliveryForm({
                        ...deliveryForm,
                        farmer: event.target.value,
                      })}
                    >
                      <option value="">Select a farmer</option>
                      {farmers.map(farmer => (
                        <option
                          key={farmer.farmer_id}
                          value={farmer.farmer_id}
                        >
                          {farmer.farmer_name}
                        </option>
                      ))}
                    </select>

                    <label className={`${labelClass} mt-4`}>Delivery Date</label>
                    <input
                      type="date"
                      required
                      className={inputClass}
                      value={deliveryForm.delivery_date}
                      onChange={event => setDeliveryForm({
                        ...deliveryForm,
                        delivery_date: event.target.value,
                      })}
                    />

                    {[
                      ['quantity_litres', 'Quantity Delivered (L)'],
                      ['accepted_litres', 'Quantity Accepted (L)'],
                      ['rejected_litres', 'Quantity Rejected (L)'],
                      ['price_per_litre', 'Price Per Litre (KSh)'],
                    ].map(([field, label]) => (
                      <div key={field} className="mt-4">
                        <label className={labelClass}>{label}</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          className={inputClass}
                          value={deliveryForm[field]}
                          onChange={event => setDeliveryForm({
                            ...deliveryForm,
                            [field]: event.target.value,
                          })}
                        />
                      </div>
                    ))}

                    <label className={`${labelClass} mt-4`}>
                      Cooperative Name
                    </label>
                    <input
                      required
                      className={inputClass}
                      value={deliveryForm.cooperative_name}
                      onChange={event => setDeliveryForm({
                        ...deliveryForm,
                        cooperative_name: event.target.value,
                      })}
                      placeholder="e.g. Kikuyu Dairy Cooperative"
                    />

                    <label className={`${labelClass} mt-4`}>
                      Delivery Status
                    </label>
                    <select
                      className={inputClass}
                      value={deliveryForm.status}
                      onChange={event => setDeliveryForm({
                        ...deliveryForm,
                        status: event.target.value,
                      })}
                    >
                      <option value="PENDING">Pending</option>
                      <option value="ACCEPTED">Accepted</option>
                      <option value="REJECTED">Rejected</option>
                    </select>

                    {farmers.length === 0 && (
                      <p className="mt-3 text-sm text-amber-700">
                        Add member farmers before recording deliveries.
                      </p>
                    )}

                    <div className="mt-6 flex gap-3">
                      <button
                        disabled={saving || farmers.length === 0}
                        className="flex-1 rounded-xl bg-green-700 px-4 py-3 font-semibold text-white disabled:opacity-50"
                      >
                        {saving
                          ? 'Saving...'
                          : editingDeliveryId
                            ? 'Update Delivery'
                            : 'Save Delivery'}
                      </button>
                      {editingDeliveryId && (
                        <button
                          type="button"
                          onClick={resetDeliveryForm}
                          className="rounded-xl border px-4 py-3 font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="rounded-2xl bg-white p-6 shadow-sm xl:col-span-2">
                    <h2 className="mb-5 text-lg font-bold">
                      Cooperative Milk Delivery History
                    </h2>

                    {deliveries.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No milk deliveries found.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[1100px] text-left text-sm">
                          <thead>
                            <tr className="border-b text-slate-500">
                              <th className="p-3">Farmer</th>
                              <th className="p-3">Date</th>
                              <th className="p-3">Delivered</th>
                              <th className="p-3">Accepted</th>
                              <th className="p-3">Rejected</th>
                              <th className="p-3">Revenue</th>
                              <th className="p-3">Status</th>
                              <th className="p-3">Payment</th>
                              <th className="p-3">Actions</th>
                            </tr>
                          </thead>

                          <tbody>
                            {deliveries.map(item => {
                              const payout = getLatestPayout(item.id)
                              const payoutInProgress = ['PROCESSING', 'UNKNOWN']
                                .includes(payout?.status)

                              return (
                              <tr key={item.id} className="border-b last:border-0">
                                <td className="p-3 font-semibold">
                                  {farmerName(item.farmer)}
                                  {item.farmer_phone && (
                                    <span className="block text-xs font-normal text-slate-500">
                                      {item.farmer_phone}
                                    </span>
                                  )}
                                </td>
                                <td className="p-3">{item.delivery_date}</td>
                                <td className="p-3">{item.quantity_litres} L</td>
                                <td className="p-3 text-green-700">
                                  {item.accepted_litres} L
                                </td>
                                <td className="p-3 text-red-600">
                                  {item.rejected_litres} L
                                </td>
                                <td className="p-3 font-semibold">
                                  KSh {formatNumber(item.total_revenue)}
                                </td>
                                <td className="p-3">{item.status}</td>
                                <td className="p-3">
                                  {item.payment_received ? (
                                    <span className="text-green-700">Paid</span>
                                  ) : payout?.status === 'PROCESSING' ? (
                                    <span className="text-amber-700">Awaiting M-Pesa</span>
                                  ) : payout?.status === 'UNKNOWN' ? (
                                    <span className="text-red-700">Check Daraja</span>
                                  ) : payout?.status === 'FAILED' ? (
                                    <span className="text-red-700">Failed</span>
                                  ) : (
                                    <span className="text-amber-600">Unpaid</span>
                                  )}
                                  {payout?.transaction_id && (
                                    <span className="block text-xs text-slate-500">
                                      Receipt: {payout.transaction_id}
                                    </span>
                                  )}
                                </td>
                                <td className="p-3">
                                  <div className="flex flex-col gap-2">
                                    {!item.payment_received && !payoutInProgress && (
                                      <button
                                        type="button"
                                        onClick={() => handleB2CPayout(item)}
                                        disabled={
                                          saving ||
                                          item.status !== 'ACCEPTED' ||
                                          Number(item.accepted_litres) <= 0 ||
                                          !item.farmer_phone
                                        }
                                        className="rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                                      >
                                        {payout?.status === 'FAILED'
                                          ? 'Retry M-Pesa payout'
                                          : 'Pay farmer via M-Pesa'}
                                      </button>
                                    )}
                                    {!item.payment_received && !item.farmer_phone && (
                                      <span className="text-xs text-red-600">
                                        Farmer phone is required
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => editDelivery(item)}
                                      disabled={item.payment_received || payoutInProgress || saving}
                                      className="w-fit rounded-lg border p-2 text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-40"
                                      aria-label={`Edit delivery from ${farmerName(item.farmer)}`}
                                    >
                                      <Pencil size={16} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteDelivery(item.id)}
                                      disabled={item.payment_received || payoutInProgress || saving}
                                      className="w-fit rounded-lg border p-2 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                                      aria-label={`Delete delivery from ${farmerName(item.farmer)}`}
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )
        ) : (

          /* =================================================
             FARMER DASHBOARD
          ================================================= */

          <>
            <div className="mb-8 grid gap-4 sm:grid-cols-3">

              <StatCard
                title="Registered Animals"
                value={animals.length}
                icon={PawPrint}
                color="green"
              />

              <StatCard
                title="Recorded Milk Production"
                value={`${formatNumber(totalMilk)} L`}
                icon={Droplets}
                color="blue"
              />

              <StatCard
                title="Recorded Delivery Revenue"
                value={`KSh ${formatNumber(totalRevenue)}`}
                icon={Truck}
                color="amber"
              />
            </div>

            <div className="mb-6 flex flex-wrap gap-2">
              {[
                ['animals', 'Livestock'],
                ['production', 'Milk Production'],
                ['deliveries', 'Milk Deliveries'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => {
                    setActiveTab(value)
                    setError('')
                    setSuccess('')
                  }}
                  className={`rounded-xl px-5 py-3 text-sm font-semibold ${
                    activeTab === value
                      ? 'bg-green-600 text-white'
                      : 'bg-white text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
                Loading dairy records...
              </div>
            ) : (
              <>
                {/* FARMER LIVESTOCK */}

                {activeTab === 'animals' && (
                  <div className="grid gap-6 lg:grid-cols-3">

                    <form
                      onSubmit={handleAnimalSubmit}
                      className="rounded-2xl bg-white p-6 shadow-sm"
                    >
                      <h2 className="mb-5 text-lg font-bold">
                        Register Livestock
                      </h2>

                      <label className={labelClass}>Animal Name</label>
                      <input
                        className={inputClass}
                        required
                        value={animalForm.name}
                        onChange={e => setAnimalForm({
                          ...animalForm,
                          name: e.target.value,
                        })}
                        placeholder="e.g. Daisy"
                      />

                      <label className={`${labelClass} mt-4`}>
                        Animal Type
                      </label>
                      <select
                        className={inputClass}
                        value={animalForm.animal_type}
                        onChange={e => setAnimalForm({
                          ...animalForm,
                          animal_type: e.target.value,
                        })}
                      >
                        <option value="COW">Cow</option>
                        <option value="GOAT">Goat</option>
                      </select>

                      <label className={`${labelClass} mt-4`}>Breed</label>
                      <input
                        className={inputClass}
                        required
                        value={animalForm.breed}
                        onChange={e => setAnimalForm({
                          ...animalForm,
                          breed: e.target.value,
                        })}
                        placeholder="e.g. Friesian"
                      />

                      <label className={`${labelClass} mt-4`}>
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        className={inputClass}
                        required
                        value={animalForm.date_of_birth}
                        onChange={e => setAnimalForm({
                          ...animalForm,
                          date_of_birth: e.target.value,
                        })}
                      />

                      <label className={`${labelClass} mt-4`}>
                        Tag Number
                      </label>
                      <input
                        className={inputClass}
                        required
                        value={animalForm.tag_number}
                        onChange={e => setAnimalForm({
                          ...animalForm,
                          tag_number: e.target.value,
                        })}
                        placeholder="e.g. AGRI-COW-003"
                      />

                      <button
                        disabled={saving}
                        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
                      >
                        <Plus size={18} />
                        {saving ? 'Saving...' : 'Register Animal'}
                      </button>
                    </form>

                    <div className="rounded-2xl bg-white p-6 shadow-sm lg:col-span-2">
                      <h2 className="mb-5 text-lg font-bold">
                        Registered Livestock
                      </h2>

                      {animals.length === 0 ? (
                        <p className="text-sm text-slate-500">
                          No animals registered yet.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {animals.map(animal => (
                            <div
                              key={animal.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
                            >
                              <div>
                                <h3 className="font-semibold">{animal.name}</h3>
                                <p className="text-sm text-slate-500">
                                  {animal.animal_type} · {animal.breed}
                                </p>
                                <p className="text-xs text-slate-400">
                                  Tag: {animal.tag_number}
                                </p>
                              </div>

                              <button
                                onClick={() => deleteAnimal(animal.id)}
                                className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                                title="Delete animal"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* FARMER MILK PRODUCTION */}

                {activeTab === 'production' && (
                  <div className="grid gap-6 lg:grid-cols-3">

                    <form
                      onSubmit={handleProductionSubmit}
                      className="rounded-2xl bg-white p-6 shadow-sm"
                    >
                      <h2 className="mb-5 text-lg font-bold">
                        Record Milk Production
                      </h2>

                      <label className={labelClass}>Select Animal</label>
                      <select
                        className={inputClass}
                        required
                        value={productionForm.animal}
                        onChange={e => setProductionForm({
                          ...productionForm,
                          animal: e.target.value,
                        })}
                      >
                        <option value="">Choose animal</option>
                        {animals.map(animal => (
                          <option key={animal.id} value={animal.id}>
                            {animal.name} ({animal.tag_number})
                          </option>
                        ))}
                      </select>

                      <label className={`${labelClass} mt-4`}>
                        Production Date
                      </label>
                      <input
                        type="date"
                        required
                        className={inputClass}
                        value={productionForm.production_date}
                        onChange={e => setProductionForm({
                          ...productionForm,
                          production_date: e.target.value,
                        })}
                      />

                      <label className={`${labelClass} mt-4`}>
                        Morning Milk (Litres)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        className={inputClass}
                        value={productionForm.morning_litres}
                        onChange={e => setProductionForm({
                          ...productionForm,
                          morning_litres: e.target.value,
                        })}
                      />

                      <label className={`${labelClass} mt-4`}>
                        Evening Milk (Litres)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        className={inputClass}
                        value={productionForm.evening_litres}
                        onChange={e => setProductionForm({
                          ...productionForm,
                          evening_litres: e.target.value,
                        })}
                      />

                      <label className={`${labelClass} mt-4`}>Notes</label>
                      <textarea
                        className={inputClass}
                        value={productionForm.notes}
                        onChange={e => setProductionForm({
                          ...productionForm,
                          notes: e.target.value,
                        })}
                      />

                      <button
                        disabled={saving || animals.length === 0}
                        className="mt-6 w-full rounded-xl bg-green-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
                      >
                        {saving ? 'Saving...' : 'Save Production'}
                      </button>

                      {animals.length === 0 && (
                        <p className="mt-3 text-xs text-amber-600">
                          Register an animal before recording production.
                        </p>
                      )}
                    </form>

                    <div className="rounded-2xl bg-white p-6 shadow-sm lg:col-span-2">
                      <h2 className="mb-5 text-lg font-bold">
                        Milk Production Records
                      </h2>

                      {production.length === 0 ? (
                        <p className="text-sm text-slate-500">
                          No production records yet.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {production.map(item => (
                            <div key={item.id} className="rounded-xl border p-4">
                              <div className="flex flex-wrap justify-between gap-2">
                                <div>
                                  <p className="font-semibold">
                                    {animalName(item.animal)}
                                  </p>
                                  <p className="text-sm text-slate-500">
                                    {item.production_date}
                                  </p>
                                </div>

                                <p className="font-bold text-green-700">
                                  {formatNumber(item.total_litres)} L
                                </p>
                              </div>

                              <p className="mt-2 text-sm text-slate-600">
                                Morning: {item.morning_litres} L · Evening: {item.evening_litres} L
                              </p>

                              {item.notes && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {item.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* FARMER MILK DELIVERIES */}

                {activeTab === 'deliveries' && (
                  <div className="grid gap-6 lg:grid-cols-3">

                    <form
                      onSubmit={handleDeliverySubmit}
                      className="rounded-2xl bg-white p-6 shadow-sm"
                    >
                      <h2 className="mb-5 text-lg font-bold">
                        Record Milk Delivery
                      </h2>

                      <label className={labelClass}>Delivery Date</label>
                      <input
                        type="date"
                        required
                        className={inputClass}
                        value={deliveryForm.delivery_date}
                        onChange={e => setDeliveryForm({
                          ...deliveryForm,
                          delivery_date: e.target.value,
                        })}
                      />

                      {[
                        ['quantity_litres', 'Quantity Delivered (L)'],
                        ['accepted_litres', 'Quantity Accepted (L)'],
                        ['rejected_litres', 'Quantity Rejected (L)'],
                        ['price_per_litre', 'Price Per Litre (KSh)'],
                      ].map(([field, label]) => (
                        <div key={field} className="mt-4">
                          <label className={labelClass}>{label}</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            className={inputClass}
                            value={deliveryForm[field]}
                            onChange={e => setDeliveryForm({
                              ...deliveryForm,
                              [field]: e.target.value,
                            })}
                          />
                        </div>
                      ))}

                      <label className={`${labelClass} mt-4`}>
                        Cooperative Name
                      </label>
                      <input
                        className={inputClass}
                        required
                        value={deliveryForm.cooperative_name}
                        onChange={e => setDeliveryForm({
                          ...deliveryForm,
                          cooperative_name: e.target.value,
                        })}
                        placeholder="e.g. Kikuyu Dairy Cooperative"
                      />

                      <label className={`${labelClass} mt-4`}>
                        Delivery Status
                      </label>
                      <select
                        className={inputClass}
                        value={deliveryForm.status}
                        onChange={e => setDeliveryForm({
                          ...deliveryForm,
                          status: e.target.value,
                        })}
                      >
                        <option value="PENDING">Pending</option>
                        <option value="ACCEPTED">Accepted</option>
                        <option value="REJECTED">Rejected</option>
                      </select>

                      <button
                        disabled={saving}
                        className="mt-6 w-full rounded-xl bg-green-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
                      >
                        {saving ? 'Saving...' : 'Save Delivery'}
                      </button>
                    </form>

                    <div className="rounded-2xl bg-white p-6 shadow-sm lg:col-span-2">
                      <h2 className="mb-5 text-lg font-bold">
                        Milk Delivery Records
                      </h2>

                      {deliveries.length === 0 ? (
                        <p className="text-sm text-slate-500">
                          No delivery records yet.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {deliveries.map(item => {
                            const payout = getLatestPayout(item.id)
                            const paymentStatus = item.payment_received
                              ? 'Paid'
                              : payout?.status === 'PROCESSING'
                                ? 'M-Pesa payout processing'
                                : payout?.status === 'UNKNOWN'
                                  ? 'Payment status needs checking'
                                  : payout?.status === 'FAILED'
                                    ? 'Payout failed'
                                    : 'Unpaid'

                            return (
                            <div key={item.id} className="rounded-xl border p-4">
                              <div className="flex flex-wrap justify-between gap-2">
                                <div>
                                  <p className="font-semibold">
                                    {item.cooperative_name}
                                  </p>
                                  <p className="text-sm text-slate-500">
                                    {item.delivery_date}
                                  </p>
                                </div>

                                <span className="h-fit rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                                  {item.status}
                                </span>
                              </div>

                              <p className="mt-3 text-sm text-slate-600">
                                Delivered: {item.quantity_litres} L · Accepted: {item.accepted_litres} L · Rejected: {item.rejected_litres} L
                              </p>

                              <p className="mt-2 font-semibold text-green-700">
                                Revenue: KSh {formatNumber(item.total_revenue)}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                Payment: {paymentStatus}
                              </p>
                              {payout?.transaction_id && (
                                <p className="mt-1 text-xs text-slate-500">
                                  M-Pesa receipt: {payout.transaction_id}
                                </p>
                              )}
                              {payout?.status === 'FAILED' && payout.result_description && (
                                <p className="mt-1 text-xs text-red-600">
                                  {payout.result_description}
                                </p>
                              )}
                            </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default Dairy
