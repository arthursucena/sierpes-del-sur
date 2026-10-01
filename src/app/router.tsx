import { createBrowserRouter } from 'react-router-dom';

import { PublicLayout } from '../components/layout/PublicLayout';
import { AdminRoute } from '../features/auth/components/AdminRoute';
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute';
import { AboutPage } from '../pages/AboutPage';
import { AdminPage } from '../pages/AdminPage';
import { EventsPage } from '../pages/EventsPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { MemberProfilePage } from '../pages/MemberProfilePage';
import { MerchandisePage } from '../pages/MerchandisePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RegisterPage } from '../pages/RegisterPage';
import { RosarioJuegaRolPage } from '../pages/RosarioJuegaRolPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
import { WeeklyTablesPage } from '../pages/WeeklyTablesPage';

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/nosotros', element: <AboutPage /> },
      { path: '/rosario-juega-rol', element: <RosarioJuegaRolPage /> },
      { path: '/eventos', element: <EventsPage /> },
      { path: '/mesas', element: <WeeklyTablesPage /> },
      { path: '/merch', element: <MerchandisePage /> },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: '/mi-legajo',
            element: <MemberProfilePage />,
          },
          {
            element: <AdminRoute />,
            children: [
              {
                path: '/admin',
                element: <AdminPage />,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '/ingresar',
    element: <LoginPage />,
  },
  {
    path: '/registro',
    element: <RegisterPage />,
  },
  {
    path: '/verificar-correo',
    element: <VerifyEmailPage />,
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);
