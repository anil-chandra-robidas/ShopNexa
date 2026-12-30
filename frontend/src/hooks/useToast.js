import { useCallback } from "react";
import { useDispatch } from "react-redux";
import { addToast } from "../features/ui/toastSlice.js";

export const useToast = () => {
  const dispatch = useDispatch();

  const success = useCallback(
    (message) => dispatch(addToast({ type: "success", message })),
    [dispatch],
  );
  const error = useCallback(
    (message) => dispatch(addToast({ type: "error", message })),
    [dispatch],
  );
  const info = useCallback(
    (message) => dispatch(addToast({ type: "info", message })),
    [dispatch],
  );

  return { success, error, info };
};
