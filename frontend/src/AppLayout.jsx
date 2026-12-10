
import { useState } from 'react'
import {
    Sprout,
    LayoutDashboard,
    Milk,
    ShoppingBasket,
    CloudSun,
    Menu,
    X,
    LogOut,
    ChevronRight
} from 'lucide-react'

export default function AppLayout({
    user,
    activePage,
    onNavigate,
    onLogout,
    children
}) {
    const [sidebarOpen, setSidebarOpen] = useState(false)

    const role = user?.role?.toUpperCase()

    const primaryNavigation = [
        { label: 'Home', page: 'dashboard' },
        { label: 'About', page: 'about' }
    ]

    const navigation = [
        {
            label: 'Dashboard',
            page: 'dashboard',
            icon: LayoutDashboard,
            roles: ['FARMER', 'BUYER', 'COOPERATIVE']
        },
        {
            label: 'AgriSphere Grow',
            page: 'grow',
            icon: Sprout,
            roles: ['FARMER']
        },
        {
            label: 'Crop Management',
            page: 'crops',
            icon: Sprout,
            roles: ['FARMER']
        },
        {
            label: 'AgriSphere Dairy',
            page: 'dairy',
            icon: Milk,
            roles: ['FARMER', 'COOPERATIVE']
        },
        {
            label: 'Marketplace',
            page: 'market',
            icon: ShoppingBasket,
            roles: ['FARMER', 'BUYER', 'COOPERATIVE']
        },
        {
            label: 'Weather',
            page: 'weather',
            icon: CloudSun,
            roles: ['FARMER']
        }
    ]

    const visibleNavigation = navigation.filter(item =>
        item.roles.includes(role)
    )

    const navigate = (page) => {
        onNavigate(page)
        setSidebarOpen(false)
    }

    const currentPage =
        primaryNavigation.find(item => item.page === activePage)?.label ||
        navigation.find(item => item.page === activePage)?.label ||
        'Home'

    return (
        <div className="min-h-screen bg-transparent flex flex-col">

            {/* Top navigation */}
            <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
                <div className="max-w-[1600px] mx-auto px-4 lg:px-8">

                    <div className="h-16 flex items-center justify-between gap-4">

                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setSidebarOpen(!sidebarOpen)}
                                className="p-2 rounded-xl hover:bg-slate-100 text-slate-700"
                                aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
                                aria-expanded={sidebarOpen}
                                aria-controls="app-sidebar"
                            >
                                {sidebarOpen ? <X size={23} /> : <Menu size={23} />}
                            </button>

                            <button
                                onClick={() => navigate('dashboard')}
                                className="flex items-center gap-2 shrink-0"
                            >
                                <div className="bg-green-700 text-white p-2 rounded-xl">
                                    <Sprout size={23} />
                                </div>

                                <div className="text-left">
                                    <h1 className="text-lg font-extrabold text-slate-800 leading-tight">
                                        AgriSphere
                                    </h1>
                                    <p className="text-[10px] text-green-700 font-semibold tracking-wider">
                                        SMART AGRICULTURE
                                    </p>
                                </div>
                            </button>
                        </div>

                        <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-1">
                            {primaryNavigation.map(item => {
                                const active = activePage === item.page

                                return (
                                    <button
                                        key={item.page}
                                        onClick={() => navigate(item.page)}
                                        aria-current={active ? 'page' : undefined}
                                        className={`border-b-2 px-3 py-2 text-sm font-semibold transition-colors ${active
                                                ? 'border-green-700 text-green-800'
                                                : 'border-transparent text-slate-600 hover:border-green-300 hover:text-green-700'
                                            }`}
                                    >
                                        {item.label}
                                    </button>
                                )
                            })}
                        </nav>

                        {/* User and actions */}
                        <div className="flex items-center gap-3">

                            <div className="hidden sm:block text-right">
                                <p className="text-sm font-bold text-slate-800">
                                    {user?.username || user?.email || 'User'}
                                </p>
                                <p className="text-xs text-slate-500 capitalize">
                                    {role?.toLowerCase() || 'Member'}
                                </p>
                            </div>

                            <button
                                onClick={onLogout}
                                className="hidden sm:flex items-center gap-2 bg-red-50 hover:bg-red-100 text-red-600 px-3 py-2 rounded-xl text-sm font-semibold"
                            >
                                <LogOut size={17} />
                                <span className="hidden xl:inline">Logout</span>
                            </button>

                        </div>
                    </div>

                </div>
            </header>

            {sidebarOpen && (
                <div className="fixed inset-0 z-50">
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        className="absolute inset-0 bg-slate-950/40"
                        aria-label="Close sidebar"
                    />

                    <aside
                        id="app-sidebar"
                        aria-label="Sidebar navigation"
                        className="absolute bottom-0 left-0 top-16 w-[min(20rem,85vw)] overflow-y-auto bg-white shadow-2xl"
                    >
                        <div className="p-5">
                            <div className="flex items-center justify-between mb-4">
                                <p className="text-xs font-bold tracking-widest text-slate-400 uppercase">
                                    Navigation
                                </p>
                                <button
                                    onClick={() => setSidebarOpen(false)}
                                    className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                                    aria-label="Close sidebar"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <nav aria-label="Primary navigation" className="space-y-1">
                                {primaryNavigation.map(item => {
                                    const active = activePage === item.page

                                    return (
                                        <button
                                            key={item.page}
                                            onClick={() => navigate(item.page)}
                                            aria-current={active ? 'page' : undefined}
                                            className={`w-full flex items-center justify-between px-3 py-3 rounded-xl text-left text-sm font-semibold ${active
                                                    ? 'bg-green-100 text-green-800'
                                                    : 'text-slate-600 hover:bg-slate-100'
                                                }`}
                                        >
                                            {item.label}
                                            <ChevronRight size={17} />
                                        </button>
                                    )
                                })}
                            </nav>

                            {visibleNavigation.some(item => item.page !== 'dashboard') && (
                                <>
                                    <p className="px-3 mt-7 mb-3 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                                        Workspace
                                    </p>

                                    <nav aria-label="Workspace navigation" className="space-y-1">
                                        {visibleNavigation
                                            .filter(item => item.page !== 'dashboard')
                                            .map(item => {
                                                const Icon = item.icon
                                                const active = activePage === item.page

                                                return (
                                                    <button
                                                        key={item.page}
                                                        onClick={() => navigate(item.page)}
                                                        aria-current={active ? 'page' : undefined}
                                                        className={`w-full flex items-center justify-between px-3 py-3 rounded-xl text-left text-sm font-semibold ${active
                                                                ? 'bg-green-100 text-green-800'
                                                                : 'text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                    >
                                                        <span className="flex items-center gap-3">
                                                            <Icon size={18} />
                                                            {item.label}
                                                        </span>
                                                        <ChevronRight size={17} />
                                                    </button>
                                                )
                                            })}
                                    </nav>
                                </>
                            )}

                            <button
                                onClick={onLogout}
                                className="sm:hidden w-full flex items-center gap-3 mt-6 px-3 py-3 rounded-xl text-left text-sm font-semibold text-red-600 hover:bg-red-50"
                            >
                                <LogOut size={18} />
                                Logout
                            </button>
                        </div>
                    </aside>
                </div>
            )}

            {/* Page heading */}
            <div className="bg-white border-b border-slate-100">
                <div className="max-w-[1600px] mx-auto px-4 lg:px-8 py-3">
                    <p className="text-sm text-slate-500">
                        AgriSphere <span className="mx-2">/</span>
                        <span className="font-semibold text-green-700">
                            {currentPage}
                        </span>
                    </p>
                </div>
            </div>

            {/* Page content */}
            <main className="flex-1 w-full">
                <div className="max-w-[1600px] mx-auto px-4 py-5 lg:px-8 lg:py-6">
                    {children}
                </div>
            </main>

            {/* Footer */}
            <footer className="bg-white border-t border-slate-200 mt-auto">
                <div className="max-w-[1600px] mx-auto px-4 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2">
                    <p className="text-base text-slate-600">
                        © {new Date().getFullYear()} AgriSphere. All rights reserved.
                    </p>

                    <p className="text-sm text-slate-600">
                        Smart Agriculture. Connected Futures.
                    </p>
                </div>
            </footer>

        </div>
    )
}
