import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Save } from "lucide-react";
import { updateUserProfile } from "../../features/auth/authSlice.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { Input } from "../../components/common/Input.jsx";
import { Button } from "../../components/common/Button.jsx";

export const ProfilePage = () => {
  const dispatch = useDispatch();
  const toast = useToast();
  const { user } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setName(user?.name || "");
    setPhone(user?.phone || "");
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Name cannot be empty.");
      return;
    }

    setSaving(true);
    const result = await dispatch(
      updateUserProfile({ name: name.trim(), phone: phone.trim() || null }),
    );
    setSaving(false);

    if (updateUserProfile.fulfilled.match(result)) {
      toast.success("Profile updated successfully");
    } else {
      setError(result.payload || "Failed to update profile");
    }
  };

  return (
    <div className="rounded-2xl border border-[#e6e8ef] bg-white p-6 shadow-[var(--shadow-card)] sm:p-7">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-slate-900">Edit Profile</h2>
        <p className="mt-1 text-sm text-slate-500">
          Update your display name and contact phone number.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 max-w-lg space-y-4">
        <Input
          id="profile-email"
          label="Email address"
          type="email"
          value={user?.email || ""}
          disabled
          hint="Email addresses are tied to your account and cannot be changed."
        />

        <Input
          id="profile-name"
          label="Full Name"
          type="text"
          required
          maxLength={150}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <Input
          id="profile-phone"
          label="Phone Number"
          type="tel"
          maxLength={30}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+8801XXXXXXXXX"
        />

        <div className="pt-2">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Changes</span>
          </Button>
        </div>
      </form>
    </div>
  );
};

export default ProfilePage;
