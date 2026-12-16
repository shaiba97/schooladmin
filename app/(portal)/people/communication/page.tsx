"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Send } from "lucide-react";
import { useI18n } from "@/lib/i18n/locale-provider";

type MessageLog = {
  id: string;
  channel: "SMS" | "EMAIL" | "IN_APP";
  recipient: string;
  subject: string;
  status: "SENT" | "FAILED" | "PENDING";
  sentAt: string;
};

const STUB_MESSAGES: MessageLog[] = [
  { id: "1", channel: "IN_APP", recipient: "All Parents", subject: "School closed tomorrow", status: "SENT", sentAt: "2026-10-10T08:00:00Z" },
  { id: "2", channel: "SMS", recipient: "Grade 10 Students", subject: "Exam schedule update", status: "SENT", sentAt: "2026-10-09T14:30:00Z" },
  { id: "3", channel: "EMAIL", recipient: "All Teachers", subject: "Staff meeting reminder", status: "FAILED", sentAt: "2026-10-09T09:15:00Z" },
  { id: "4", channel: "SMS", recipient: "Class 3A Parents", subject: "Field trip permission slip", status: "PENDING", sentAt: "2026-10-10T07:45:00Z" },
  { id: "5", channel: "EMAIL", recipient: "Ahmed Hassan", subject: "Fee payment reminder", status: "SENT", sentAt: "2026-10-08T16:20:00Z" },
];

export default function CommunicationPage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = React.useState("history");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t("people.communication.title")}</h1>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="history">{t("people.communication.messageHistory")}</TabsTrigger>
          <TabsTrigger value="delivery">{t("people.communication.deliveryStatus")}</TabsTrigger>
        </TabsList>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare size={18} />
                {t("people.communication.sentMessages")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-start">
                      <th className="pb-2 pe-4 font-medium">{t("people.communication.colChannel")}</th>
                      <th className="pb-2 pe-4 font-medium">{t("people.communication.colRecipient")}</th>
                      <th className="pb-2 pe-4 font-medium">{t("people.communication.colSubject")}</th>
                      <th className="pb-2 pe-4 font-medium">{t("people.colStatus")}</th>
                      <th className="pb-2 font-medium">{t("people.communication.colSentAt")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STUB_MESSAGES.map((msg) => (
                      <tr key={msg.id} className="border-b last:border-0">
                        <td className="py-3 pe-4">
                          <Badge variant={msg.channel === "SMS" ? "default" : msg.channel === "EMAIL" ? "secondary" : "outline"}>
                            {msg.channel}
                          </Badge>
                        </td>
                        <td className="py-3 pe-4 font-medium"><bdi>{msg.recipient}</bdi></td>
                        <td className="py-3 pe-4"><bdi>{msg.subject}</bdi></td>
                        <td className="py-3 pe-4">
                          <Badge variant={msg.status === "SENT" ? "default" : msg.status === "FAILED" ? "destructive" : "secondary"}>
                            {msg.status === "SENT" ? t("people.communication.sent") : msg.status === "FAILED" ? t("people.communication.failedStatus") : t("people.communication.pendingStatus")}
                          </Badge>
                        </td>
                        <td className="py-3 text-muted-foreground">
                          <bdi dir="ltr">{new Date(msg.sentAt).toLocaleString()}</bdi>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="delivery">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send size={18} />
                {t("people.communication.deliverySummary")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border p-4 text-center">
                  <p className="text-2xl font-bold">3</p>
                  <p className="text-sm text-muted-foreground">{t("people.communication.delivered")}</p>
                </div>
                <div className="rounded-lg border p-4 text-center">
                  <p className="text-2xl font-bold">1</p>
                  <p className="text-sm text-muted-foreground">{t("people.communication.failed")}</p>
                </div>
                <div className="rounded-lg border p-4 text-center">
                  <p className="text-2xl font-bold">1</p>
                  <p className="text-sm text-muted-foreground">{t("people.communication.pending")}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
