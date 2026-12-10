
import { useEffect, useState } from 'react'
import API from './api'

import {
    ArrowLeft,
    ShoppingBasket,
    Plus,
    RefreshCw,
    Package,
    MapPin,
    CalendarDays,
    ShoppingCart,
    ClipboardList,
    CheckCircle,
    AlertCircle,
    Smartphone,
    CreditCard,
    Truck,
    ImagePlus,
    Tag,
    Store
} from 'lucide-react'

const INITIAL_FORM = {
    category: 'CROP',
    produce_name: '',
    description: '',
    quantity: '',
    unit: 'kg',
    price_per_unit: '',
    location: '',
    harvest_date: '',
    status: 'AVAILABLE'
}

export default function Market({ user, onBack }) {
    const role = user?.role?.toUpperCase()

    const isFarmer = role === 'FARMER'
    const isCooperative = role === 'COOPERATIVE'
    const isSeller = isFarmer || isCooperative
    const isBuyer = role === 'BUYER'

    const [activeTab, setActiveTab] = useState('browse')

    const [listings, setListings] = useState([])
    const [myListings, setMyListings] = useState([])
    const [orders, setOrders] = useState([])
    const [farmerOrders, setFarmerOrders] = useState([])
    const [payments, setPayments] = useState([])

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [payingOrderId, setPayingOrderId] = useState(null)
    const [fulfillingOrderId, setFulfillingOrderId] = useState(null)

    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    const [showForm, setShowForm] = useState(false)
    const [selectedListing, setSelectedListing] = useState(null)

    const [orderQuantity, setOrderQuantity] = useState('')
    const [paymentPhone, setPaymentPhone] = useState('')

    const [form, setForm] = useState({
        ...INITIAL_FORM,
        category: isCooperative ? 'ANIMAL' : 'CROP'
    })

    const [imageFile, setImageFile] = useState(null)
    const [imagePreview, setImagePreview] = useState('')

    // Convert API responses into arrays.
    const getArray = (data) => {
        if (Array.isArray(data)) return data
        return data?.results || []
    }

    // Format currency.
    const money = (amount) =>
        `KSh ${Number(amount || 0).toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`

    // Handle image URLs returned by Django.
    const getImageUrl = (image) => {
        if (!image) return ''

        if (image.startsWith('http')) {
            return image
        }

        return `http://127.0.0.1:8000${image.startsWith('/') ? '' : '/'}${image}`
    }

    const getListingImage = (item) => {
        const produceName = item.produce_name?.toLowerCase() || ''

        if (produceName.includes('milk')) return '/images/dairy-cows.jpg'

        if (item.image) return getImageUrl(item.image)

        if (produceName.includes('spinach') || produceName.includes('sukuma')) {
            return '/images/agrisphere-hero.jpg'
        }

        return ''
    }

    // Handle API errors.
    const formatError = (err, fallback) => {
        const data = err.response?.data

        if (data?.detail) return data.detail

        if (data && typeof data === 'object') {
            return Object.entries(data)
                .map(([key, value]) => {
                    const message = Array.isArray(value)
                        ? value.join(', ')
                        : String(value)

                    return `${key}: ${message}`
                })
                .join(' | ')
        }

        return fallback
    }

    // Find the latest payment for an order.
    const getPayment = (orderId) => {
        const matching = payments
            .filter(
                (payment) =>
                    Number(payment.order_id) === Number(orderId)
            )
            .sort(
                (a, b) =>
                    new Date(b.created_at) - new Date(a.created_at)
            )

        return matching[0] || null
    }

    // Load marketplace information.
    const loadMarket = async () => {
        setLoading(true)
        setError('')

        try {
            const requests = [
                API.get('market/listings/'),
                API.get('payments/my-payments/')
            ]

            if (isSeller) {
                requests.push(
                    API.get('market/my-listings/'),
                    API.get('market/farmer-orders/')
                )
            }

            if (isBuyer) {
                requests.push(API.get('market/orders/'))
            }

            const responses = await Promise.all(requests)

            setListings(getArray(responses[0].data))
            setPayments(getArray(responses[1].data))

            let index = 2

            if (isSeller) {
                setMyListings(getArray(responses[index].data))
                setFarmerOrders(getArray(responses[index + 1].data))
                index += 2
            } else {
                setMyListings([])
                setFarmerOrders([])
            }

            if (isBuyer) {
                setOrders(getArray(responses[index].data))
            } else {
                setOrders([])
            }
        } catch (err) {
            setError(
                formatError(
                    err,
                    'Could not load marketplace information. Please try again.'
                )
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadMarket()
    }, [isSeller, isBuyer])

    // Update form fields.
    const handleFormChange = (e) => {
        const { name, value } = e.target

        setForm((previous) => ({
            ...previous,
            [name]: value
        }))
    }

    // Select a produce photo.
    const handleImageChange = (e) => {
        const file = e.target.files?.[0]

        if (!file) return

        if (!file.type.startsWith('image/')) {
            setError('Please select a valid image file.')
            e.target.value = ''
            return
        }

        if (file.size > 5 * 1024 * 1024) {
            setError('Your image must be 5MB or smaller.')
            e.target.value = ''
            return
        }

        setError('')

        if (imagePreview) {
            URL.revokeObjectURL(imagePreview)
        }

        setImageFile(file)
        setImagePreview(URL.createObjectURL(file))
    }

    // Reset the listing form.
    const resetForm = () => {
        if (imagePreview) {
            URL.revokeObjectURL(imagePreview)
        }

        setForm({
            ...INITIAL_FORM,
            category: isCooperative ? 'ANIMAL' : 'CROP'
        })

        setImageFile(null)
        setImagePreview('')
        setShowForm(false)
    }

    // Create a produce listing with an optional photo.
    const addListing = async (e) => {
        e.preventDefault()

        if (!isSeller) {
            setError('You are not allowed to create produce listings.')
            return
        }

        if (isCooperative && form.category !== 'ANIMAL') {
            setError('Cooperatives can only list animal products.')
            return
        }

        setSaving(true)
        setError('')
        setSuccess('')

        try {
            const payload = new FormData()

            Object.entries(form).forEach(([key, value]) => {
                if (
                    value !== '' &&
                    value !== null &&
                    value !== undefined
                ) {
                    payload.append(key, value)
                }
            })

            if (imageFile) {
                payload.append('image', imageFile)
            }

            await API.post('market/listings/', payload)

            setSuccess('Your produce has been listed successfully!')

            resetForm()

            await loadMarket()
            setActiveTab('my-listings')
        } catch (err) {
            setError(
                formatError(
                    err,
                    'Could not add your produce. Check the information and try again.'
                )
            )
        } finally {
            setSaving(false)
        }
    }

    // Place a buyer order.
    const placeOrder = async (e) => {
        e.preventDefault()

        if (!selectedListing || Number(orderQuantity) <= 0) {
            setError('Enter a valid order quantity.')
            return
        }

        if (
            Number(orderQuantity) >
            Number(selectedListing.quantity)
        ) {
            setError('Your order exceeds the available quantity.')
            return
        }

        setSaving(true)
        setError('')
        setSuccess('')

        try {
            await API.post('market/orders/', {
                listing: selectedListing.id,
                quantity_ordered: Number(orderQuantity)
            })

            setSuccess('Your order has been placed successfully!')

            setSelectedListing(null)
            setOrderQuantity('')

            await loadMarket()
            setActiveTab('orders')
        } catch (err) {
            setError(
                formatError(
                    err,
                    'Could not place your order. Please try again.'
                )
            )
        } finally {
            setSaving(false)
        }
    }

    // Initiate M-Pesa payment.
    const payForOrder = async (order) => {
        if (!paymentPhone.trim()) {
            setError('Enter your M-Pesa phone number first.')
            return
        }

        const existingPayment = getPayment(order.id)

        if (existingPayment?.status === 'PAID') {
            setError('This order has already been paid.')
            return
        }

        if (existingPayment?.status === 'PROCESSING') {
            setError(
                'A payment is already processing. Check your phone or refresh the payment status.'
            )
            return
        }

        setPayingOrderId(order.id)
        setError('')
        setSuccess('')

        try {
            await API.post('payments/initiate/', {
                order_id: order.id,
                phone_number: paymentPhone.trim()
            })

            setSuccess(
                `M-Pesa payment request sent for order #${order.id}. Check your phone and enter your M-Pesa PIN.`
            )

            await loadMarket()
        } catch (err) {
            setError(
                formatError(
                    err,
                    'Could not initiate M-Pesa payment. Please try again.'
                )
            )
        } finally {
            setPayingOrderId(null)
        }
    }

    // Confirm fulfilment only after verified payment.
    const confirmFulfilment = async (order) => {
        const payment = getPayment(order.id)

        if (payment?.status !== 'PAID') {
            setError(
                'You can only confirm fulfilment after payment has been verified.'
            )
            return
        }

        const confirmed = window.confirm(
            `Are you sure you want to confirm fulfilment of order #${order.id}?`
        )

        if (!confirmed) return

        setFulfillingOrderId(order.id)
        setError('')
        setSuccess('')

        try {
            await API.post(
                `payments/orders/${order.id}/confirm-fulfilment/`
            )

            setSuccess(
                `Order #${order.id} has been marked as completed.`
            )

            await loadMarket()
        } catch (err) {
            setError(
                formatError(
                    err,
                    'Could not confirm fulfilment. Please try again.'
                )
            )
        } finally {
            setFulfillingOrderId(null)
        }
    }

    // Available listings.
    const availableListings = listings.filter(
        (item) => item.status === 'AVAILABLE'
    )

    // Payment status badge.
    const paymentBadge = (status) => {
        const styles = {
            PAID: 'bg-green-100 text-green-700',
            PROCESSING: 'bg-blue-100 text-blue-700',
            PENDING: 'bg-yellow-100 text-yellow-700',
            FAILED: 'bg-red-100 text-red-700'
        }

        return (
            <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                    styles[status] ||
                    'bg-slate-100 text-slate-600'
                }`}
            >
                {status || 'UNPAID'}
            </span>
        )
    }

    return (
        <div className="min-h-screen bg-transparent p-4 md:p-8">
            <div className="mx-auto max-w-7xl">

                {/* Header */}
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={onBack}
                            className="rounded-xl border bg-white p-3 hover:bg-slate-100"
                        >
                            <ArrowLeft size={20} />
                        </button>

                        <div>
                            <h1 className="text-2xl font-bold text-slate-800">
                                AgriSphere Market
                            </h1>

                            <p className="text-sm text-slate-500">
                                {isCooperative
                                    ? 'Manage livestock and animal product listings.'
                                    : isFarmer
                                        ? 'Connect your farm produce with buyers.'
                                        : 'Discover agricultural produce and connect with sellers.'}
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={loadMarket}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50"
                    >
                        <RefreshCw size={17} />
                        Refresh
                    </button>
                </div>

                {/* Alerts */}
                {error && (
                    <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        <AlertCircle size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {success && (
                    <div className="mb-5 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                        <CheckCircle size={18} className="shrink-0" />
                        <span>{success}</span>
                    </div>
                )}

                {/* Dashboard cards */}
                <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

                    <div className="rounded-2xl bg-white p-5 shadow-sm">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="text-sm text-slate-500">
                                Available Produce
                            </span>
                            <ShoppingBasket className="text-green-600" />
                        </div>

                        <p className="text-3xl font-bold">
                            {availableListings.length}
                        </p>
                    </div>

                    {isSeller && (
                        <>
                            <div className="rounded-2xl bg-white p-5 shadow-sm">
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="text-sm text-slate-500">
                                        My Listings
                                    </span>
                                    <Package className="text-blue-600" />
                                </div>

                                <p className="text-3xl font-bold">
                                    {myListings.length}
                                </p>
                            </div>

                            <div className="rounded-2xl bg-white p-5 shadow-sm">
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="text-sm text-slate-500">
                                        Customer Orders
                                    </span>
                                    <ShoppingCart className="text-purple-600" />
                                </div>

                                <p className="text-3xl font-bold">
                                    {farmerOrders.length}
                                </p>
                            </div>
                        </>
                    )}

                    {isBuyer && (
                        <>
                            <div className="rounded-2xl bg-white p-5 shadow-sm">
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="text-sm text-slate-500">
                                        My Orders
                                    </span>
                                    <ClipboardList className="text-blue-600" />
                                </div>

                                <p className="text-3xl font-bold">
                                    {orders.length}
                                </p>
                            </div>

                            <div className="rounded-2xl bg-white p-5 shadow-sm">
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="text-sm text-slate-500">
                                        Successful Payments
                                    </span>
                                    <CreditCard className="text-green-600" />
                                </div>

                                <p className="text-3xl font-bold">
                                    {payments.filter(
                                        (payment) => payment.status === 'PAID'
                                    ).length}
                                </p>
                            </div>
                        </>
                    )}
                </div>

                {/* Navigation tabs */}
                <div className="mb-6 flex flex-wrap gap-2">

                    <button
                        onClick={() => setActiveTab('browse')}
                        className={`rounded-xl px-5 py-3 text-sm font-semibold ${
                            activeTab === 'browse'
                                ? 'bg-green-700 text-white'
                                : 'bg-white text-slate-600'
                        }`}
                    >
                        Browse Produce
                    </button>

                    {isSeller && (
                        <>
                            <button
                                onClick={() => setActiveTab('my-listings')}
                                className={`rounded-xl px-5 py-3 text-sm font-semibold ${
                                    activeTab === 'my-listings'
                                        ? 'bg-green-700 text-white'
                                        : 'bg-white text-slate-600'
                                }`}
                            >
                                My Listings
                            </button>

                            <button
                                onClick={() => setActiveTab('farmer-orders')}
                                className={`rounded-xl px-5 py-3 text-sm font-semibold ${
                                    activeTab === 'farmer-orders'
                                        ? 'bg-green-700 text-white'
                                        : 'bg-white text-slate-600'
                                }`}
                            >
                                Customer Orders
                            </button>
                        </>
                    )}

                    {isBuyer && (
                        <button
                            onClick={() => setActiveTab('orders')}
                            className={`rounded-xl px-5 py-3 text-sm font-semibold ${
                                activeTab === 'orders'
                                    ? 'bg-green-700 text-white'
                                    : 'bg-white text-slate-600'
                            }`}
                        >
                            My Orders
                        </button>
                    )}
                </div>

                {/* Add produce button */}
                {isSeller && activeTab === 'my-listings' && (
                    <div className="mb-5 flex justify-end">
                        <button
                            onClick={() => {
                                setError('')
                                setSuccess('')
                                setShowForm(!showForm)
                            }}
                            className="flex items-center gap-2 rounded-xl bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800"
                        >
                            <Plus size={18} />
                            Add Produce
                        </button>
                    </div>
                )}

                {/* Listing form */}
                {isSeller && showForm && (
                    <form
                        onSubmit={addListing}
                        className="mb-8 rounded-2xl bg-white p-6 shadow-sm"
                    >
                        <div className="mb-5">
                            <h2 className="text-xl font-bold text-slate-800">
                                Register Produce
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Add your product details and upload a clear photo.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                            {/* Category */}
                            {isFarmer && (
                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Produce Category
                                    </label>

                                    <select
                                        name="category"
                                        value={form.category}
                                        onChange={handleFormChange}
                                        required
                                        className="w-full rounded-xl border p-3"
                                    >
                                        <option value="CROP">
                                            Crops and Vegetables
                                        </option>

                                        <option value="ANIMAL">
                                            Livestock and Animal Products
                                        </option>
                                    </select>
                                </div>
                            )}

                            {isCooperative && (
                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Produce Category
                                    </label>

                                    <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm font-semibold text-green-800">
                                        <Store size={18} />
                                        Livestock and Animal Products
                                    </div>
                                </div>
                            )}

                            {/* Produce name */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Produce Name
                                </label>

                                <input
                                    name="produce_name"
                                    value={form.produce_name}
                                    onChange={handleFormChange}
                                    placeholder="e.g. Fresh Milk, Eggs, Maize"
                                    required
                                    className="w-full rounded-xl border p-3"
                                />
                            </div>

                            {/* Quantity */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Available Quantity
                                </label>

                                <input
                                    name="quantity"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={form.quantity}
                                    onChange={handleFormChange}
                                    placeholder="Enter quantity"
                                    required
                                    className="w-full rounded-xl border p-3"
                                />
                            </div>

                            {/* Unit */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Measurement Unit
                                </label>

                                <select
                                    name="unit"
                                    value={form.unit}
                                    onChange={handleFormChange}
                                    className="w-full rounded-xl border p-3"
                                >
                                    <option value="kg">Kilograms (kg)</option>
                                    <option value="bag">Bags</option>
                                    <option value="crate">Crates</option>
                                    <option value="piece">Pieces</option>
                                    <option value="bunch">Bunches</option>
                                    <option value="litre">Litres</option>
                                    <option value="head">Head of livestock</option>
                                </select>
                            </div>

                            {/* Price */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Price Per Unit (KSh)
                                </label>

                                <input
                                    name="price_per_unit"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={form.price_per_unit}
                                    onChange={handleFormChange}
                                    placeholder="Enter price"
                                    required
                                    className="w-full rounded-xl border p-3"
                                />
                            </div>

                            {/* Location */}
                            <div>
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Farm / Market Location
                                </label>

                                <input
                                    name="location"
                                    value={form.location}
                                    onChange={handleFormChange}
                                    placeholder="e.g. Kikuyu, Kiambu"
                                    required
                                    className="w-full rounded-xl border p-3"
                                />
                            </div>

                            {/* Harvest date */}
                            {isFarmer && form.category === 'CROP' && (
                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Harvest Date
                                    </label>

                                    <input
                                        name="harvest_date"
                                        type="date"
                                        value={form.harvest_date}
                                        onChange={handleFormChange}
                                        className="w-full rounded-xl border p-3"
                                    />
                                </div>
                            )}

                            {/* Description */}
                            <div className="md:col-span-2">
                                <label className="mb-2 block text-sm font-semibold text-slate-700">
                                    Product Description
                                </label>

                                <textarea
                                    name="description"
                                    value={form.description}
                                    onChange={handleFormChange}
                                    placeholder="Describe your produce, quality, breed, freshness or other details..."
                                    rows="3"
                                    className="w-full rounded-xl border p-3"
                                />
                            </div>

                            {/* Image upload */}
                            <div className="rounded-xl border border-dashed border-green-300 bg-green-50 p-4 md:col-span-2">
                                <div className="mb-3 flex items-center gap-2 text-green-800">
                                    <ImagePlus size={21} />

                                    <span className="font-semibold">
                                        Upload Produce Photo
                                    </span>
                                </div>

                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleImageChange}
                                    className="w-full text-sm"
                                />

                                <p className="mt-2 text-xs text-slate-500">
                                    Choose a clear product photo. Maximum file size: 5MB.
                                </p>

                                {imagePreview && (
                                    <div className="mt-4">
                                        <p className="mb-2 text-sm font-semibold text-slate-700">
                                            Image Preview
                                        </p>

                                        <img
                                            src={imagePreview}
                                            alt="Produce preview"
                                            className="h-56 w-full rounded-xl object-cover md:w-80"
                                        />

                                        <button
                                            type="button"
                                            onClick={() => {
                                                URL.revokeObjectURL(imagePreview)
                                                setImagePreview('')
                                                setImageFile(null)
                                            }}
                                            className="mt-2 text-sm font-semibold text-red-600"
                                        >
                                            Remove Photo
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="mt-6 flex flex-wrap gap-3">
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-green-700 px-6 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                            >
                                {saving ? 'Publishing...' : 'Publish Listing'}
                            </button>

                            <button
                                type="button"
                                onClick={resetForm}
                                className="rounded-xl bg-slate-100 px-6 py-3 font-semibold text-slate-700 hover:bg-slate-200"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                )}

                {/* Main marketplace content */}
                {loading ? (
                    <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
                        Loading marketplace...
                    </div>
                ) : (
                    <>

                        {/* Browse produce */}
                        {activeTab === 'browse' && (
                            <>
                                <div className="mb-5">
                                    <h2 className="text-xl font-bold text-slate-800">
                                        Available Agricultural Produce
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-500">
                                        Browse available products and connect with sellers.
                                    </p>
                                </div>

                                {availableListings.length === 0 ? (
                                    <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
                                        <ShoppingBasket
                                            size={42}
                                            className="mx-auto mb-3 text-green-600"
                                        />

                                        <p className="font-semibold">
                                            No produce listings are available yet.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                                        {availableListings.map((item) => (
                                            <div
                                                key={item.id}
                                                className="overflow-hidden rounded-2xl bg-white shadow-sm transition hover:shadow-md"
                                            >
                                                {/* Product image */}
                                                {getListingImage(item) ? (
                                                    <img
                                                        src={getListingImage(item)}
                                                        alt={item.produce_name}
                                                        className="h-52 w-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex h-52 items-center justify-center bg-green-50 text-green-700">
                                                        <ShoppingBasket size={55} />
                                                    </div>
                                                )}

                                                <div className="p-5">
                                                    <div className="mb-3 flex items-center justify-between gap-2">
                                                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                                                            Available
                                                        </span>

                                                        <span className="flex items-center gap-1 text-xs text-slate-500">
                                                            <Tag size={13} />

                                                            {item.category === 'ANIMAL'
                                                                ? 'Animal Products'
                                                                : 'Crops & Vegetables'}
                                                        </span>
                                                    </div>

                                                    <h3 className="text-xl font-bold text-slate-800">
                                                        {item.produce_name}
                                                    </h3>

                                                    <p className="mt-2 min-h-10 text-sm text-slate-500">
                                                        {item.description ||
                                                            'Fresh agricultural produce'}
                                                    </p>

                                                    <div className="mt-4 space-y-2 text-sm text-slate-600">
                                                        <p>
                                                            <Package
                                                                size={15}
                                                                className="mr-2 inline"
                                                            />
                                                            {item.quantity} {item.unit}
                                                        </p>

                                                        <p>
                                                            <MapPin
                                                                size={15}
                                                                className="mr-2 inline"
                                                            />
                                                            {item.location}
                                                        </p>

                                                        {item.harvest_date && (
                                                            <p>
                                                                <CalendarDays
                                                                    size={15}
                                                                    className="mr-2 inline"
                                                                />
                                                                Harvest: {item.harvest_date}
                                                            </p>
                                                        )}

                                                        <p>
                                                            <Store
                                                                size={15}
                                                                className="mr-2 inline"
                                                            />
                                                            Seller: {item.farmer_name || 'AgriSphere Seller'}
                                                        </p>
                                                    </div>

                                                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                                                        <div>
                                                            <p className="text-xs text-slate-500">
                                                                Price per {item.unit}
                                                            </p>

                                                            <p className="text-lg font-bold text-green-700">
                                                                {money(item.price_per_unit)}
                                                            </p>
                                                        </div>

                                                        {isBuyer && (
                                                            <button
                                                                onClick={() => {
                                                                    setSelectedListing(item)
                                                                    setOrderQuantity('')
                                                                    setError('')
                                                                    setSuccess('')
                                                                }}
                                                                className="flex items-center gap-2 rounded-xl bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                                                            >
                                                                <ShoppingCart size={16} />
                                                                Order
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}

                        {/* My listings */}
                        {activeTab === 'my-listings' && isSeller && (
                            <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
                                <div className="p-5">
                                    <h2 className="text-xl font-bold text-slate-800">
                                        My Produce Listings
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-500">
                                        Manage the products you have published.
                                    </p>
                                </div>

                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-100 text-slate-600">
                                        <tr>
                                            <th className="p-4">Photo</th>
                                            <th className="p-4">Produce</th>
                                            <th className="p-4">Category</th>
                                            <th className="p-4">Quantity</th>
                                            <th className="p-4">Price / Unit</th>
                                            <th className="p-4">Location</th>
                                            <th className="p-4">Status</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {myListings.map((item) => (
                                            <tr key={item.id} className="border-t">
                                                <td className="p-4">
                                                    {getListingImage(item) ? (
                                                        <img
                                                            src={getListingImage(item)}
                                                            alt={item.produce_name}
                                                            className="h-14 w-14 rounded-lg object-cover"
                                                        />
                                                    ) : (
                                                        <span className="text-xs text-slate-400">
                                                            No photo
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="p-4 font-semibold">
                                                    {item.produce_name}
                                                </td>

                                                <td className="p-4">
                                                    {item.category === 'ANIMAL'
                                                        ? 'Animal'
                                                        : 'Crops'}
                                                </td>

                                                <td className="p-4">
                                                    {item.quantity} {item.unit}
                                                </td>

                                                <td className="p-4">
                                                    {money(item.price_per_unit)}
                                                </td>

                                                <td className="p-4">
                                                    {item.location}
                                                </td>

                                                <td className="p-4">
                                                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                                        item.status === 'AVAILABLE'
                                                            ? 'bg-green-100 text-green-700'
                                                            : 'bg-slate-100 text-slate-600'
                                                    }`}>
                                                        {item.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {myListings.length === 0 && (
                                    <div className="p-10 text-center text-slate-500">
                                        <Package
                                            size={40}
                                            className="mx-auto mb-3 text-slate-300"
                                        />

                                        <p>You have not listed any produce yet.</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Buyer and seller orders */}
                        {(
                            (activeTab === 'orders' && isBuyer) ||
                            (activeTab === 'farmer-orders' && isSeller)
                        ) && (
                            <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
                                <div className="p-5">
                                    <h2 className="text-xl font-bold text-slate-800">
                                        {isSeller
                                            ? 'Customer Orders'
                                            : 'My Orders'}
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-500">
                                        {isSeller
                                            ? 'Review customer payments and confirm order fulfilment.'
                                            : 'Track your orders and pay securely using M-Pesa.'}
                                    </p>
                                </div>

                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-100 text-slate-600">
                                        <tr>
                                            <th className="p-4">Produce</th>
                                            <th className="p-4">Quantity</th>
                                            <th className="p-4">Total Amount</th>
                                            <th className="p-4">Order Status</th>
                                            <th className="p-4">Payment</th>
                                            <th className="p-4">Receipt</th>
                                            <th className="p-4">Order Date</th>
                                            <th className="p-4">Action</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {(isSeller ? farmerOrders : orders).map((order) => {
                                            const payment = getPayment(order.id)

                                            return (
                                                <tr
                                                    key={order.id}
                                                    className="border-t align-top"
                                                >
                                                    <td className="p-4 font-semibold">
                                                        {order.produce_name || order.listing}

                                                        <p className="text-xs font-normal text-slate-400">
                                                            Order #{order.id}
                                                        </p>
                                                    </td>

                                                    <td className="p-4">
                                                        {order.quantity_ordered}
                                                    </td>

                                                    <td className="p-4 font-semibold">
                                                        {money(order.total_amount)}
                                                    </td>

                                                    <td className="p-4">
                                                        {order.status}
                                                    </td>

                                                    <td className="p-4">
                                                        {paymentBadge(payment?.status)}
                                                    </td>

                                                    <td className="p-4 font-mono text-xs">
                                                        {payment?.mpesa_receipt_number || '-'}
                                                    </td>

                                                    <td className="p-4">
                                                        {order.order_date
                                                            ? new Date(order.order_date).toLocaleDateString()
                                                            : '-'}
                                                    </td>

                                                    <td className="min-w-64 p-4">
                                                        {/* Buyer payment actions */}
                                                        {isBuyer && (
                                                            <div className="space-y-2">
                                                                {payment?.status === 'PAID' ? (
                                                                    <p className="flex items-center gap-2 text-sm font-semibold text-green-700">
                                                                        <CheckCircle size={16} />
                                                                        Payment successful
                                                                    </p>
                                                                ) : payment?.status === 'PROCESSING' ? (
                                                                    <div>
                                                                        <p className="mb-2 text-xs text-blue-700">
                                                                            Payment processing. Check your phone.
                                                                        </p>

                                                                        <button
                                                                            onClick={loadMarket}
                                                                            className="rounded-lg border px-3 py-2 text-xs font-semibold"
                                                                        >
                                                                            Check Status
                                                                        </button>
                                                                    </div>
                                                                ) : order.status === 'COMPLETED' ? (
                                                                    <span className="text-xs text-slate-500">
                                                                        Order completed
                                                                    </span>
                                                                ) : (
                                                                    <>
                                                                        <input
                                                                            type="tel"
                                                                            value={paymentPhone}
                                                                            onChange={(e) => setPaymentPhone(e.target.value)}
                                                                            placeholder="M-Pesa number e.g. 0712345678"
                                                                            className="w-full rounded-lg border p-2 text-xs"
                                                                        />

                                                                        <button
                                                                            onClick={() => payForOrder(order)}
                                                                            disabled={payingOrderId === order.id}
                                                                            className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                                                                        >
                                                                            <Smartphone size={15} />

                                                                            {payingOrderId === order.id
                                                                                ? 'Sending request...'
                                                                                : 'Pay with M-Pesa'}
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Seller fulfilment actions */}
                                                        {isSeller && (
                                                            <div className="space-y-2">
                                                                {payment?.status === 'PAID' &&
                                                                order.status !== 'COMPLETED' ? (
                                                                    <button
                                                                        onClick={() => confirmFulfilment(order)}
                                                                        disabled={fulfillingOrderId === order.id}
                                                                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                                                                    >
                                                                        <Truck size={15} />

                                                                        {fulfillingOrderId === order.id
                                                                            ? 'Confirming...'
                                                                            : 'Confirm Fulfilment'}
                                                                    </button>
                                                                ) : order.status === 'COMPLETED' ? (
                                                                    <span className="flex items-center gap-1 text-xs font-semibold text-green-700">
                                                                        <CheckCircle size={15} />
                                                                        Fulfilled
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-xs text-slate-500">
                                                                        Awaiting verified payment
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>

                                {(isSeller ? farmerOrders : orders).length === 0 && (
                                    <div className="p-10 text-center text-slate-500">
                                        <ClipboardList
                                            size={40}
                                            className="mx-auto mb-3 text-slate-300"
                                        />

                                        <p>No orders have been recorded yet.</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}

                {/* Place order modal */}
                {selectedListing && isBuyer && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <form
                            onSubmit={placeOrder}
                            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
                        >
                            <h2 className="mb-2 text-xl font-bold text-slate-800">
                                Place Produce Order
                            </h2>

                            {getListingImage(selectedListing) && (
                                <img
                                    src={getListingImage(selectedListing)}
                                    alt={selectedListing.produce_name}
                                    className="mb-4 h-40 w-full rounded-xl object-cover"
                                />
                            )}

                            <p className="mb-2 font-semibold">
                                {selectedListing.produce_name}
                            </p>

                            <p className="mb-5 text-sm text-slate-500">
                                {money(selectedListing.price_per_unit)} per {selectedListing.unit}
                            </p>

                            <label className="mb-2 block text-sm font-semibold">
                                Quantity required ({selectedListing.unit})
                            </label>

                            <input
                                type="number"
                                min="0.01"
                                max={selectedListing.quantity}
                                step="0.01"
                                value={orderQuantity}
                                onChange={(e) => setOrderQuantity(e.target.value)}
                                required
                                className="w-full rounded-xl border p-3"
                                placeholder="Enter quantity"
                            />

                            <p className="mt-3 text-sm text-slate-500">
                                Available: {selectedListing.quantity} {selectedListing.unit}
                            </p>

                            <p className="mt-2 font-semibold text-green-700">
                                Estimated Total: {money(
                                    Number(orderQuantity || 0) *
                                    Number(selectedListing.price_per_unit)
                                )}
                            </p>

                            <div className="mt-6 flex gap-3">
                                <button
                                    type="submit"
                                    disabled={
                                        saving ||
                                        Number(orderQuantity) <= 0 ||
                                        Number(orderQuantity) > Number(selectedListing.quantity)
                                    }
                                    className="flex-1 rounded-xl bg-green-700 px-4 py-3 font-semibold text-white disabled:opacity-50"
                                >
                                    {saving ? 'Placing order...' : 'Confirm Order'}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedListing(null)
                                        setOrderQuantity('')
                                    }}
                                    className="rounded-xl bg-slate-100 px-4 py-3 font-semibold"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </div>
    )
}
