
import { useState } from 'react'
import { Leaf, Lock, Mail, User, Phone, ArrowRight } from 'lucide-react'
import API from './api'

function Auth({ onLogin }) {
    const [isRegister, setIsRegister] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [showMission, setShowMission] = useState(false)

    const [form, setForm] = useState({
        username: '',
        email: '',
        password: '',
        role: 'FARMER',
        phone_number: '',
    })

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setSuccess('')
        setLoading(true)

        try {
            if (isRegister) {
                await API.post('accounts/register/', form)
                setSuccess('Account created successfully! You can now log in.')
                setIsRegister(false)
                setForm({
                    username: form.username,
                    email: '',
                    password: '',
                    role: form.role,
                    phone_number: '',
                })
            } else {
                const response = await API.post('accounts/login/', {
                    username: form.username,
                    password: form.password,
                })

                localStorage.setItem('access_token', response.data.access)
                localStorage.setItem('refresh_token', response.data.refresh)

                onLogin()
            }
        } catch (err) {
            const data = err.response?.data
            setError(
                data
                    ? Object.values(data).flat().join(' ')
                    : 'Unable to connect to AgriSphere. Check that the server is running.'
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="auth-page">
            <div className="auth-floating-circles" aria-hidden="true">
                <span className="auth-floating-circle auth-floating-circle-one" />
                <span className="auth-floating-circle auth-floating-circle-two" />
                <span className="auth-floating-circle auth-floating-circle-three" />
                <span className="auth-floating-circle auth-floating-circle-four" />
                <span className="auth-floating-circle auth-floating-circle-five" />
            </div>
            <main className="auth-card">
                <section className="auth-brand-panel">
                    <div>
                        <div className="auth-brand">
                            <div className="auth-brand-icon">
                                <Leaf size={27} />
                            </div>
                            <div>
                                <h1 className="auth-brand-name" aria-label="AgriSphere">
                                    <span aria-hidden="true">
                                        {'AgriSphere'.split('').map((letter, index) => (
                                            <span
                                                className="auth-writing-letter"
                                                key={`${letter}-${index}`}
                                                style={{ animationDelay: `${index * 75}ms` }}
                                            >
                                                {letter}
                                            </span>
                                        ))}
                                    </span>
                                </h1>
                                <p className="auth-brand-caption">A brighter way to grow</p>
                            </div>
                        </div>

                        <p
                            className="auth-signature"
                            aria-label="Smart agriculture. Connected futures."
                        >
                            <span aria-hidden="true">
                                {'Smart agriculture. Connected futures.'.split('').map((letter, index) => (
                                    <span
                                        className="auth-writing-letter"
                                        key={`${letter}-${index}`}
                                        style={{ animationDelay: `${850 + index * 36}ms` }}
                                    >
                                        {letter === ' ' ? '\u00a0' : letter}
                                    </span>
                                ))}
                            </span>
                        </p>

                        <h2 className="auth-brand-heading">
                            Growing a smarter agricultural future.
                        </h2>
                        <p className="auth-brand-description">
                            Manage your farm, monitor dairy production and connect
                            with agricultural markets through one integrated platform.
                        </p>
                    </div>

                    <p className="auth-brand-footnote">
                        Rooted in community. Growing with you.
                    </p>
                </section>

                <section className="auth-form-panel">
                    <h2 className="text-3xl font-bold text-gray-800 mb-2">
                        {isRegister ? 'Create Account' : 'Welcome Back'}
                    </h2>

                    <p className="text-gray-500 mb-8">
                        {isRegister
                            ? 'Join AgriSphere and get connected.'
                            : 'Sign in to access your agricultural dashboard.'}
                    </p>

                    {error && (
                        <div className="bg-red-50 text-red-700 p-3 rounded-lg mb-4 text-sm">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="bg-green-50 text-green-700 p-3 rounded-lg mb-4 text-sm">
                            {success}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">

                        <div>
                            <label className="text-sm font-semibold text-gray-700">
                                Username
                            </label>
                            <div className="relative mt-2">
                                <User className="absolute left-3 top-3.5 text-gray-400" size={19} />
                                <input
                                    id="auth-username"
                                    name="username"
                                    value={form.username}
                                    onChange={handleChange}
                                    placeholder="Enter username"
                                    required
                                    className="w-full border border-gray-200 rounded-xl py-3 pl-11 pr-4 outline-none focus:ring-2 focus:ring-green-600"
                                />
                            </div>
                        </div>

                        {isRegister && (
                            <>
                                <div>
                                    <label className="text-sm font-semibold text-gray-700">
                                        Email Address
                                    </label>
                                    <div className="relative mt-2">
                                        <Mail className="absolute left-3 top-3.5 text-gray-400" size={19} />
                                        <input
                                            type="email"
                                            name="email"
                                            value={form.email}
                                            onChange={handleChange}
                                            placeholder="Enter email"
                                            required
                                            className="w-full border border-gray-200 rounded-xl py-3 pl-11 pr-4 outline-none focus:ring-2 focus:ring-green-600"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="text-sm font-semibold text-gray-700">
                                        Phone Number
                                    </label>
                                    <div className="relative mt-2">
                                        <Phone className="absolute left-3 top-3.5 text-gray-400" size={19} />
                                        <input
                                            name="phone_number"
                                            value={form.phone_number}
                                            onChange={handleChange}
                                            placeholder="e.g. 0712345678"
                                            className="w-full border border-gray-200 rounded-xl py-3 pl-11 pr-4 outline-none focus:ring-2 focus:ring-green-600"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="text-sm font-semibold text-gray-700">
                                        Account Type
                                    </label>
                                    <select
                                        name="role"
                                        value={form.role}
                                        onChange={handleChange}
                                        className="w-full mt-2 border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-600"
                                    >
                                        <option value="FARMER">Farmer</option>
                                        <option value="BUYER">Buyer</option>
                                        <option value="COOPERATIVE">Dairy Cooperative</option>
                                    </select>
                                </div>
                            </>
                        )}

                        <div>
                            <label className="text-sm font-semibold text-gray-700">
                                Password
                            </label>
                            <div className="relative mt-2">
                                <Lock className="absolute left-3 top-3.5 text-gray-400" size={19} />
                                <input
                                    type="password"
                                    name="password"
                                    value={form.password}
                                    onChange={handleChange}
                                    placeholder="Enter password"
                                    required
                                    minLength={8}
                                    className="w-full border border-gray-200 rounded-xl py-3 pl-11 pr-4 outline-none focus:ring-2 focus:ring-green-600"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-[#17633d] hover:bg-[#124d30] disabled:opacity-60 text-white py-3.5 rounded-xl font-semibold transition"
                        >
                            {loading
                                ? 'Please wait...'
                                : isRegister
                                    ? 'Create Account'
                                    : 'Sign In'}
                            {!loading && <ArrowRight size={18} className="inline ml-2" />}
                        </button>
                    </form>

                    <p className="text-center text-sm text-gray-500 mt-7">
                        {isRegister
                            ? 'Already have an account?'
                            : "Don't have an account?"}

                        <button
                            onClick={() => {
                                setIsRegister(!isRegister)
                                setError('')
                                setSuccess('')
                            }}
                            className="text-green-700 font-bold ml-2"
                        >
                            {isRegister ? 'Sign In' : 'Register'}
                        </button>
                    </p>
                </section>
            </main>

            <footer className="auth-footer">
                <span>© {new Date().getFullYear()} AgriSphere</span>
                <button
                    type="button"
                    className="auth-footer-link"
                    onClick={() => setShowMission(!showMission)}
                    aria-expanded={showMission}
                >
                    {showMission ? 'Close our mission' : 'Our mission'}
                </button>
                <a className="auth-footer-link" href="#auth-username">
                    Sign in
                </a>
                {showMission && (
                    <p className="auth-footer-mission">
                        Empowering farmers, connecting markets and growing stronger
                        communities through smart agriculture.
                    </p>
                )}
            </footer>
        </div>
    )
}

export default Auth
