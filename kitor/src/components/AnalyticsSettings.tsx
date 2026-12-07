import { useTranslation } from "@kitor/ui";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AnalyticsSettings() {
  const { language } = useTranslation();
  const hebrew = language === "he";
  const [enabled, setEnabled] = useState<boolean>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void invoke<boolean>("analytics_enabled").then(setEnabled, () => setFailed(true));
  }, []);

  async function save(value: boolean) {
    setSaving(true);
    setFailed(false);
    try {
      await invoke("set_analytics_enabled", { enabled: value });
      setEnabled(value);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{hebrew ? "נתוני שימוש" : "Usage analytics"}</CardTitle>
        <CardDescription>
          {hebrew
            ? "אם תאפשרו שיתוף, מהפתיחה הבאה קיטור ישלח ל־Google Analytics מזהה התקנה אקראי, סוג מערכת הפעלה, גרסת קיטור וזמן פתיחה."
            : "If enabled, Kitor sends a random installation ID, OS family, Kitor version, and launch time to Google Analytics starting with the next launch."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={enabled ?? false}
            disabled={enabled === undefined || saving}
            onChange={(event) => void save(event.target.checked)}
          />
          {hebrew ? "שיתוף נתוני שימוש" : "Share usage analytics"}
        </label>
        <button
          type="button"
          className="mt-2 underline"
          onClick={() => void openUrl("https://github.com/yhaggai/kitor/blob/v1/PRIVACY.md")}
        >
          {hebrew ? "מדיניות פרטיות" : "Privacy policy"}
        </button>
        {failed && (
          <p role="alert">
            {hebrew
              ? "לא ניתן לעדכן את הגדרת נתוני השימוש."
              : "Could not update the usage analytics setting."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
