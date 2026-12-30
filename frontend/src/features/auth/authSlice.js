import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import {
  getMeApi,
  loginApi,
  registerApi,
  logoutApi,
  updateProfileApi,
} from "../../api/auth.api.js";
import {
  getStoredToken,
  setStoredToken,
  clearStoredToken,
} from "../../utils/token.js";
import { extractErrorMessage } from "../../utils/format.js";

export const bootstrapAuth = createAsyncThunk(
  "auth/bootstrap",
  async (_, { rejectWithValue }) => {
    const token = getStoredToken();
    if (!token) return null;
    try {
      const res = await getMeApi();
      return res.data;
    } catch (error) {
      clearStoredToken();
      return rejectWithValue(extractErrorMessage(error, "Session expired"));
    }
  },
);

export const loginUser = createAsyncThunk(
  "auth/login",
  async (credentials, { rejectWithValue }) => {
    try {
      const res = await loginApi(credentials);
      setStoredToken(res.data.token);
      return res.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Login failed"));
    }
  },
);

export const registerUser = createAsyncThunk(
  "auth/register",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await registerApi(payload);
      return res.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Registration failed"));
    }
  },
);

export const updateUserProfile = createAsyncThunk(
  "auth/updateProfile",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await updateProfileApi(payload);
      return res.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Failed to update profile"));
    }
  },
);

export const logoutUser = createAsyncThunk("auth/logout", async () => {
  try {
    if (getStoredToken()) {
      await logoutApi();
    }
  } catch {
    // Always clear client session even if token was already expired/revoked.
  } finally {
    clearStoredToken();
  }
  return null;
});

const initialState = {
  user: null,
  token: getStoredToken(),
  isAuthenticated: false,
  initialized: false,
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    forceLogout(state) {
      clearStoredToken();
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.initialized = true;
      state.loading = false;
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAuth.pending, (state) => {
        state.loading = true;
      })
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        state.loading = false;
        state.initialized = true;
        if (action.payload) {
          state.user = action.payload;
          state.isAuthenticated = true;
          state.token = getStoredToken();
        } else {
          state.user = null;
          state.isAuthenticated = false;
          state.token = null;
        }
      })
      .addCase(bootstrapAuth.rejected, (state) => {
        state.loading = false;
        state.initialized = true;
        state.user = null;
        state.isAuthenticated = false;
        state.token = null;
      })
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.initialized = true;
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state) => {
        state.loading = false;
        state.error = null;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(updateUserProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        state.error = null;
      });
  },
});

export const { forceLogout, clearAuthError } = authSlice.actions;
export default authSlice.reducer;
