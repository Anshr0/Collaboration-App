import { useState, useEffect } from 'react';
import { userApi } from '../../services/api';

const AuthDebug = () => {
  const [debugInfo, setDebugInfo] = useState<Record<string, unknown>>({});

  useEffect(() => {
    const gatherDebugInfo = async () => {
      const accessToken = localStorage.getItem('accessToken');
      const refreshToken = localStorage.getItem('refreshToken');
      const userStr = localStorage.getItem('user');
      
      let userFromStorage = null;
      let userFromAPI = null;
      
      try {
        userFromStorage = userStr ? JSON.parse(userStr) : null;
      } catch {
        userFromStorage = { error: 'Failed to parse user from localStorage' };
      }
      
      try {
        userFromAPI = await userApi.getCurrentUserFromAPI();
      } catch (e) {
        userFromAPI = { error: e instanceof Error ? e.message : 'Unknown error' };
      }
      
      setDebugInfo({
        hasAccessToken: !!accessToken,
        hasRefreshToken: !!refreshToken,
        accessTokenLength: accessToken?.length || 0,
        userFromStorage,
        userFromAPI,
        timestamp: new Date().toISOString(),
      });
    };
    
    gatherDebugInfo();
  }, []);

  return (
    <div className="fixed bottom-4 right-4 bg-white border border-gray-300 rounded-lg p-4 shadow-lg max-w-md">
      <h3 className="text-sm font-bold mb-2">Auth Debug Info</h3>
      <pre className="text-xs bg-gray-100 p-2 rounded overflow-auto max-h-40">
        {JSON.stringify(debugInfo, null, 2)}
      </pre>
      <button
        onClick={() => window.location.reload()}
        className="mt-2 px-2 py-1 bg-blue-500 text-white text-xs rounded"
      >
        Reload
      </button>
    </div>
  );
};

export default AuthDebug;
