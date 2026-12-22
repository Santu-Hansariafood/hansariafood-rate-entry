import { toast } from "@/utils/toast/toast";

export const notifyRateUpdateDelivery = (delivery) => {
  if (!delivery) {
    toast.error("Rate saved, but notification status was not returned.");
    return;
  }

  if (delivery.error) {
    const queuedMessage = delivery.queuedRecipients
      ? ` ${delivery.queuedRecipients} recipient(s) were queued.`
      : "";
    toast.error(
      `Rate saved, but HansariaConnect could not queue the notification: ${delivery.error}.${queuedMessage}`,
    );
    return;
  }

  if (delivery.queuedRecipients > 0) {
    const skippedMessage = delivery.skipped
      ? ` ${delivery.skipped} recipient(s) were skipped.`
      : "";
    toast.success(
      `Rate saved. HansariaConnect queued an update for ${delivery.queuedRecipients} recipient(s); delivery is not confirmed.${skippedMessage}`,
    );
    return;
  }

  toast.error(
    `Rate saved, but HansariaConnect did not queue a notification. ${delivery.skipped || 0} recipient(s) were skipped.`,
  );
};
