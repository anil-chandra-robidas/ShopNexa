import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { Provider, useDispatch } from "react-redux";
import { store } from "./app/store.js";
import { router } from "./app/router.jsx";
import { bootstrapAuth } from "./features/auth/authSlice.js";
import { fetchCart } from "./features/cart/cartSlice.js";
import { ToastContainer } from "./components/common/ToastContainer.jsx";
import { ErrorBoundary } from "./components/common/ErrorBoundary.jsx";
import "./styles/index.css";

const AppBootstrap = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(bootstrapAuth()).then((res) => {
      if (bootstrapAuth.fulfilled.match(res) && res.payload) {
        dispatch(fetchCart());
      }
    });
  }, [dispatch]);

  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
      <ToastContainer />
    </ErrorBoundary>
  );
};

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Provider store={store}>
      <AppBootstrap />
    </Provider>
  </React.StrictMode>,
);
