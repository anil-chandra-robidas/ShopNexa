import { useSelector } from "react-redux";

export const useAuth = () => {
  const auth = useSelector((state) => state.auth);
  return {
    ...auth,
    isAdmin: auth.isAuthenticated && auth.user?.role === "admin",
  };
};
