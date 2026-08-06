import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { userApi } from '../services/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const OAuth2CallbackPage: React.FC = () => {
  useDocumentTitle('Signing In...');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const processOAuth2Callback = async () => {
      const accessToken = searchParams.get('access_token');
      const refreshToken = searchParams.get('refresh_token');

      if (accessToken && refreshToken) {
        // Store tokens in localStorage
        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', refreshToken);
        
        // Get and store user information
        try {
          const userInfo = await userApi.getCurrentUserFromAPI();
          localStorage.setItem('user', JSON.stringify(userInfo));
        } catch (userErr) {
          console.warn('Failed to get user info from /auth/me:', userErr);
          // Fallback to JWT decoding
          try {
            const userInfo = await userApi.getCurrentUser();
            localStorage.setItem('user', JSON.stringify(userInfo));
          } catch (jwtErr) {
            console.warn('Failed to get user info from JWT:', jwtErr);
            // Continue anyway, user info can be fetched later
          }
        }
        
        // Redirect to dashboard
        navigate('/dashboard');
      } else {
        // If no tokens, redirect to login with error
        navigate('/login?error=oauth2_failed');
      }
    };

    processOAuth2Callback();
  }, [searchParams, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <h2 className="text-xl font-semibold text-gray-800 mb-2">Completing sign in...</h2>
        <p className="text-gray-600">Please wait while we redirect you to your dashboard.</p>
      </div>
    </div>
  );
};

export default OAuth2CallbackPage;