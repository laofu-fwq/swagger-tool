import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const routes = [
  { path: '/', component: HomeView },
  {
    path: '/detail/:id',
    component: () => import('../views/DetailView.vue'),
  },
]

export default createRouter({
  history: createWebHashHistory(),
  routes,
})
