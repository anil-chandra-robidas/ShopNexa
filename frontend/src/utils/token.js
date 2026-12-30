const TOKEN_KEY = "shopnexa_access_token";

// Store short-lived JWT access token in sessionStorage (clears when tab closes,
// reducing persistent XSS exposure compared to localStorage).
export const getStoredToken = () => {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = (token) => {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors (private mode / restricted environments)
  }
};

export const clearStoredToken = () => setStoredToken(null);
