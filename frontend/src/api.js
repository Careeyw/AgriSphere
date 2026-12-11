
import axios from 'axios'

const API = axios.create({
    baseURL: 'https://agrisphere-backend-jsxt.onrender.com/api/',
})

// Automatically attach the logged-in user's access token
API.interceptors.request.use((config) => {
    const token = localStorage.getItem('access_token')

    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }

    // Let Axios set the correct multipart boundary for image uploads.
    if (config.data instanceof FormData) {
        delete config.headers['Content-Type']
    } else if (config.data && typeof config.data === 'object') {
        config.headers['Content-Type'] = 'application/json'
    }

    return config
})

export default API
