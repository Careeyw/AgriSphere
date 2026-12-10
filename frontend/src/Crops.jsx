
import { useEffect, useState } from 'react'
import {
    Sprout,
    Plus,
    Calendar,
    MapPin,
    Trash2,
    ArrowLeft,
    Leaf,
    X
} from 'lucide-react'
import API from './api'

const cropOptions = [
    ['SUKUMA_WIKI', 'Sukuma Wiki'],
    ['SPINACH', 'Spinach'],
    ['MANAGU', 'Managu'],
    ['TERERE', 'Terere'],
    ['KUNDE', 'Kunde'],
    ['CABBAGE', 'Cabbage'],
    ['LETTUCE', 'Lettuce'],
    ['TOMATOES', 'Tomatoes'],
    ['CAPSICUM', 'Capsicum'],
    ['EGGPLANT', 'Eggplant'],
    ['CUCUMBER', 'Cucumber'],
    ['COURGETTES', 'Courgettes'],
    ['CARROTS', 'Carrots'],
    ['ONIONS', 'Onions'],
    ['BEETROOT', 'Beetroot'],
    ['BROCCOLI', 'Broccoli'],
    ['CAULIFLOWER', 'Cauliflower'],
    ['GREEN_BEANS', 'Green Beans'],
    ['OTHER', 'Other'],
]

const initialForm = {
    farm: '',
    name: 'SUKUMA_WIKI',
    planting_date: '',
    expected_harvest_date: '',
    area_planted: '',
    notes: '',
}

export default function Crops({ onBack }) {
    const [farms, setFarms] = useState([])
    const [crops, setCrops] = useState([])
    const [form, setForm] = useState(initialForm)
    const [showForm, setShowForm] = useState(false)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    const getRecords = (data) =>
        Array.isArray(data) ? data : data?.results || []

    const loadData = async () => {
        setLoading(true)
        setError('')

        try {
            const [farmResponse, cropResponse] = await Promise.all([
                API.get('grow/farms/'),
                API.get('grow/crops/'),
            ])

            setFarms(getRecords(farmResponse.data))
            setCrops(getRecords(cropResponse.data))
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                'Unable to load farms and crops. Please try again.'
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadData()
    }, [])

    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value,
        })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setSaving(true)
        setError('')
        setSuccess('')

        try {
            await API.post('grow/crops/', {
                ...form,
                farm: Number(form.farm),
                area_planted: Number(form.area_planted),
            })

            setSuccess('Crop registered successfully!')
            setForm(initialForm)
            setShowForm(false)
            await loadData()
        } catch (err) {
            const data = err.response?.data
            const message = data
                ? Object.entries(data)
                    .map(([field, messages]) =>
                        `${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`
                    )
                    .join(' | ')
                : 'Unable to register crop. Please try again.'

            setError(message)
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this crop?')) {
            return
        }

        setError('')
        setSuccess('')

        try {
            await API.delete(`grow/crops/${id}/`)
            setSuccess('Crop deleted successfully!')
            await loadData()
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                'Unable to delete crop.'
            )
        }
    }

    const getCropLabel = (value) =>
        cropOptions.find(([code]) => code === value)?.[1] || value

    return (
        <div className="min-h-screen bg-transparent p-4 md:p-8">
            <div className="max-w-7xl mx-auto">

                <button
                    onClick={onBack}
                    className="flex items-center gap-2 text-slate-600 hover:text-green-700 mb-6"
                >
                    <ArrowLeft size={20} />
                    Back to Dashboard
                </button>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="bg-green-100 p-3 rounded-xl">
                                <Sprout className="text-green-700" size={28} />
                            </div>
                            <h1 className="text-3xl font-bold text-slate-800">
                                Crop Management
                            </h1>
                        </div>
                        <p className="text-slate-500">
                            Register and manage crops across your farms.
                        </p>
                    </div>

                    <button
                        onClick={() => {
                            setShowForm(!showForm)
                            setError('')
                            setSuccess('')
                        }}
                        disabled={farms.length === 0}
                        className="flex items-center justify-center gap-2 bg-green-700 hover:bg-green-800 disabled:bg-slate-400 text-white px-5 py-3 rounded-xl font-semibold"
                    >
                        {showForm ? <X size={19} /> : <Plus size={19} />}
                        {showForm ? 'Close Form' : 'Register Crop'}
                    </button>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-5">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl mb-5">
                        {success}
                    </div>
                )}

                {farms.length === 0 && !loading && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl mb-5">
                        You need to register a farm in AgriSphere Grow before adding crops.
                    </div>
                )}

                {showForm && (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-8">
                        <h2 className="text-xl font-bold text-slate-800 mb-6">
                            Register a New Crop
                        </h2>

                        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Select Farm
                                </label>
                                <select
                                    name="farm"
                                    value={form.farm}
                                    onChange={handleChange}
                                    required
                                    className="w-full border border-slate-300 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                                >
                                    <option value="">Choose a farm</option>
                                    {farms.map((farm) => (
                                        <option key={farm.id} value={farm.id}>
                                            {farm.name} - {farm.location}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Crop Name
                                </label>
                                <select
                                    name="name"
                                    value={form.name}
                                    onChange={handleChange}
                                    required
                                    className="w-full border border-slate-300 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                                >
                                    {cropOptions.map(([code, label]) => (
                                        <option key={code} value={code}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Planting Date
                                </label>
                                <input
                                    type="date"
                                    name="planting_date"
                                    value={form.planting_date}
                                    onChange={handleChange}
                                    required
                                    className="w-full border border-slate-300 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Expected Harvest Date
                                </label>
                                <input
                                    type="date"
                                    name="expected_harvest_date"
                                    value={form.expected_harvest_date}
                                    onChange={handleChange}
                                    required
                                    min={form.planting_date || undefined}
                                    className="w-full border border-slate-300 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Area Planted (Acres)
                                </label>
                                <input
                                    type="number"
                                    name="area_planted"
                                    value={form.area_planted}
                                    onChange={handleChange}
                                    min="0.01"
                                    step="0.01"
                                    required
                                    placeholder="e.g. 0.5"
                                    className="w-full border border-slate-300 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Notes
                                </label>
                                <input
                                    type="text"
                                    name="notes"
                                    value={form.notes}
                                    onChange={handleChange}
                                    placeholder="Optional crop details"
                                    className="w-full border border-slate-300 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                                />
                            </div>

                            <div className="md:col-span-2 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white px-7 py-3 rounded-xl font-semibold"
                                >
                                    {saving ? 'Saving...' : 'Save Crop'}
                                </button>
                            </div>

                        </form>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">

                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                        <p className="text-slate-500 text-sm">Registered Crops</p>
                        <h2 className="text-3xl font-bold text-green-700 mt-2">
                            {crops.length}
                        </h2>
                    </div>

                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                        <p className="text-slate-500 text-sm">Registered Farms</p>
                        <h2 className="text-3xl font-bold text-slate-800 mt-2">
                            {farms.length}
                        </h2>
                    </div>

                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                        <p className="text-slate-500 text-sm">Total Area Under Crops</p>
                        <h2 className="text-3xl font-bold text-slate-800 mt-2">
                            {crops.reduce(
                                (total, crop) => total + Number(crop.area_planted || 0),
                                0
                            ).toFixed(2)} acres
                        </h2>
                    </div>

                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                    <h2 className="text-xl font-bold text-slate-800 mb-6">
                        My Registered Crops
                    </h2>

                    {loading ? (
                        <p className="text-slate-500">Loading crops...</p>
                    ) : crops.length === 0 ? (
                        <div className="text-center py-12">
                            <Leaf size={45} className="mx-auto text-green-300 mb-3" />
                            <p className="text-slate-600 font-semibold">
                                No crops registered yet.
                            </p>
                            <p className="text-slate-400 text-sm mt-1">
                                Register your first crop to get started.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {crops.map((crop) => {
                                const farm = farms.find(
                                    (item) => item.id === crop.farm
                                )
                                const isSukumaWiki = crop.name === 'SUKUMA_WIKI'

                                return (
                                    <div
                                        key={crop.id}
                                        className="border border-slate-200 rounded-xl bg-white overflow-hidden hover:shadow-md transition"
                                    >
                                        {isSukumaWiki && (
                                            <img
                                                src="/images/agrisphere-hero.jpg"
                                                alt="Green farm landscape for Sukuma Wiki"
                                                className="h-40 w-full object-cover"
                                            />
                                        )}

                                        <div className="p-5">
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="bg-green-100 p-3 rounded-xl">
                                                    <Sprout className="text-green-700" size={23} />
                                                </div>

                                                <button
                                                    onClick={() => handleDelete(crop.id)}
                                                    className="text-red-500 hover:bg-red-50 p-2 rounded-lg"
                                                    title="Delete crop"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>

                                            <h3 className="font-bold text-lg text-slate-800">
                                                {getCropLabel(crop.name)}
                                            </h3>

                                            <p className="text-sm text-slate-500 flex items-center gap-2 mt-2">
                                                <MapPin size={15} />
                                                {farm?.name || `Farm #${crop.farm}`}
                                            </p>

                                            <div className="border-t border-slate-100 mt-4 pt-4 space-y-3 text-sm text-slate-600">
                                                <p className="flex items-center gap-2">
                                                    <Calendar size={16} className="text-green-700" />
                                                    Planted: {crop.planting_date}
                                                </p>

                                                <p className="flex items-center gap-2">
                                                    <Calendar size={16} className="text-green-700" />
                                                    Expected harvest: {crop.expected_harvest_date}
                                                </p>

                                                <p>
                                                    <strong>Area:</strong> {crop.area_planted} acres
                                                </p>

                                                {crop.notes && (
                                                    <p className="text-slate-500">
                                                        {crop.notes}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

            </div>
        </div>
    )
}
