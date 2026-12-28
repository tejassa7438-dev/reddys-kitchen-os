
import { useEffect, useState } from "react";
import {
  doc,
  getDoc,
  setDoc,
} from "firebase/firestore";
import toast from "react-hot-toast";
import {
  Store,
  Phone,
  MapPin,
  Receipt,
  IndianRupee,
  Smartphone,
  Save,
  Settings as SettingsIcon,
} from "lucide-react";

import AdminLayout from "../../components/admin/AdminLayout";
import Button from "../../components/ui/Button";
import Loading from "../../components/ui/Loading";
import { db } from "../../services/firebase";

interface SettingsData {
  restaurantName: string;
  phone: string;
  address: string;
  gst: string;
  currency: string;
  upiId: string;
}

const defaultSettings: SettingsData = {
  restaurantName: "REDDY'S KITCHEN",
  phone: "",
  address: "",
  gst: "",
  currency: "INR",
  upiId: "",
};

function Settings() {
  const [settings, setSettings] =
    useState<SettingsData>(defaultSettings);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSettings() {
      try {
        const snapshot = await getDoc(
          doc(db, "settings", "restaurant")
        );

        if (snapshot.exists()) {
          setSettings({
            ...defaultSettings,
            ...(snapshot.data() as SettingsData),
          });
        }
      } catch {
        toast.error("Failed to load settings.");
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  function updateField(
    field: keyof SettingsData,
    value: string
  ) {
    setSettings((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  async function saveSettings() {
    try {
      await setDoc(
        doc(db, "settings", "restaurant"),
        settings
      );

      toast.success("Settings saved successfully.");
    } catch {
      toast.error("Failed to save settings.");
    }
  }

  const inputClass =
    "w-full bg-[#250910] border border-[#713044] rounded-xl px-4 py-3 text-[#fff3e5] placeholder:text-[#987680] outline-none focus:border-[#e7bd68] focus:ring-1 focus:ring-[#e7bd68]/30 transition";

  const labelClass =
    "block mb-2 text-sm font-semibold text-[#e7bd68]";

  const panelClass =
    "bg-[#35101a] border border-[#713044] rounded-2xl p-5 sm:p-7";

  if (loading) {
    return (
      <AdminLayout title="Settings">
        <Loading />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Settings">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* PAGE INTRO */}
        <div>
          <p className="text-[#e7bd68] text-xs font-bold tracking-[0.2em] uppercase mb-2">
            Restaurant Configuration
          </p>

          <h1 className="text-3xl font-bold text-[#fff3e5]">
            Settings
          </h1>

          <p className="text-[#c8aeb4] mt-2">
            Manage your restaurant information and payment details.
          </p>
        </div>

        {/* RESTAURANT INFORMATION */}
        <section className={panelClass}>
          <div className="flex items-center gap-3 mb-7">
            <div className="bg-[#250910] border border-[#713044] p-3 rounded-xl">
              <Store className="text-[#e7bd68]" size={23} />
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#fff3e5]">
                Restaurant Information
              </h2>

              <p className="text-[#c8aeb4] text-sm mt-1">
                Basic details displayed for your restaurant.
              </p>
            </div>
          </div>

          <div className="grid gap-6">

            <div>
              <label className={labelClass}>
                <span className="inline-flex items-center gap-2">
                  <Store size={15} />
                  Restaurant Name
                </span>
              </label>

              <input
                type="text"
                value={settings.restaurantName}
                onChange={(e) =>
                  updateField("restaurantName", e.target.value)
                }
                className={inputClass}
                placeholder="Restaurant name"
              />
            </div>

            <div>
              <label className={labelClass}>
                <span className="inline-flex items-center gap-2">
                  <Phone size={15} />
                  Phone Number
                </span>
              </label>

              <input
                type="text"
                value={settings.phone}
                onChange={(e) =>
                  updateField("phone", e.target.value)
                }
                className={inputClass}
                placeholder="Enter restaurant phone number"
              />
            </div>

            <div>
              <label className={labelClass}>
                <span className="inline-flex items-center gap-2">
                  <MapPin size={15} />
                  Restaurant Address
                </span>
              </label>

              <textarea
                rows={3}
                value={settings.address}
                onChange={(e) =>
                  updateField("address", e.target.value)
                }
                className={`${inputClass} resize-none`}
                placeholder="Enter restaurant address"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              <div>
                <label className={labelClass}>
                  <span className="inline-flex items-center gap-2">
                    <Receipt size={15} />
                    GST Number
                  </span>
                </label>

                <input
                  type="text"
                  value={settings.gst}
                  onChange={(e) =>
                    updateField("gst", e.target.value)
                  }
                  className={inputClass}
                  placeholder="Enter GST number"
                />
              </div>

              <div>
                <label className={labelClass}>
                  <span className="inline-flex items-center gap-2">
                    <IndianRupee size={15} />
                    Currency
                  </span>
                </label>

                <input
                  type="text"
                  value={settings.currency}
                  onChange={(e) =>
                    updateField("currency", e.target.value)
                  }
                  className={inputClass}
                  placeholder="INR"
                />
              </div>

            </div>
          </div>
        </section>

        {/* PAYMENT INFORMATION */}
        <section className={panelClass}>
          <div className="flex items-center gap-3 mb-7">
            <div className="bg-[#250910] border border-[#713044] p-3 rounded-xl">
              <Smartphone className="text-[#e7bd68]" size={23} />
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#fff3e5]">
                Payment Information
              </h2>

              <p className="text-[#c8aeb4] text-sm mt-1">
                Configure your restaurant's UPI details.
              </p>
            </div>
          </div>

          <div>
            <label className={labelClass}>
              UPI ID
            </label>

            <input
              type="text"
              value={settings.upiId}
              onChange={(e) =>
                updateField("upiId", e.target.value)
              }
              placeholder="example@upi"
              className={inputClass}
            />

            <p className="text-[#c8aeb4] text-xs mt-2">
              Enter the UPI ID used to receive restaurant payments.
            </p>
          </div>
        </section>

        {/* SAVE */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#250910] border border-[#713044] rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <SettingsIcon className="text-[#e7bd68]" size={21} />

            <div>
              <p className="font-semibold text-[#fff3e5]">
                Restaurant Settings
              </p>

              <p className="text-[#c8aeb4] text-xs mt-1">
                Save your changes to Firestore.
              </p>
            </div>
          </div>

          <Button
            variant="success"
            onClick={saveSettings}
          >
            <span className="inline-flex items-center gap-2">
              <Save size={17} />
              Save Settings
            </span>
          </Button>
        </div>

      </div>
    </AdminLayout>
  );
}

export default Settings;
