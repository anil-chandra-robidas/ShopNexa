import { createSlice } from "@reduxjs/toolkit";

let nextToastId = 1;

const toastSlice = createSlice({
  name: "toast",
  initialState: {
    items: [],
  },
  reducers: {
    addToast(state, action) {
      const { type = "info", message, duration = 4000 } = action.payload;
      if (!message) return;
      state.items.push({
        id: nextToastId++,
        type,
        message,
        duration,
      });
    },
    removeToast(state, action) {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
  },
});

export const { addToast, removeToast } = toastSlice.actions;
export default toastSlice.reducer;
