import {
  attachmentConfirmResponseSchema,
  attachmentUploadResponseSchema,
  componentResolversResponseSchema,
  attachmentDownloadResponseSchema,
  complaintDetailResponseSchema,
  complaintIdentityResponseSchema,
  ccmQueueResponseSchema,
  ccmMergeCandidatesResponseSchema,
  ccmRoutedMetadataResponseSchema,
  ccmTriageRequestSchema,
  ccmTriageResponseSchema,
  complaintListResponseSchema,
  complaintSubmissionResponseSchema,
  complaintTransitionRequestSchema,
  complaintTransitionResponseSchema,
  complaintRemarkRequestSchema,
  complaintRemarkResponseSchema,
  delegateComplaintRequestSchema,
  reassignComplaintTaskRequestSchema,
  forwardComplaintRequestSchema,
  shareComplaintRequestSchema,
  ownershipComponentOptionsResponseSchema,
  mergeComplaintRequestSchema,
  mergeComplaintResponseSchema,
  dashboardSummaryResponseSchema,
  mergedComplaintSummaryResponseSchema,
  type ComplaintListQuery,
  type ComplaintTransitionRequest,
  type ComplaintRemarkRequest,
  type DelegateComplaintRequest,
  type ForwardComplaintRequest,
  type ShareComplaintRequest,
  selectableComponentsResponseSchema,
  type ComplaintCategory,
} from "@cmp3/shared";
import { getCsrfToken } from "./auth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

type ApiEnvelope<T> = { data?: T; error?: { message?: string } };

async function apiRequest<T>(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
    ...init,
    signal,
    credentials: "include",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  const payload = await response.json() as ApiEnvelope<T>;
  if (!response.ok || payload.data === undefined) throw new Error(payload.error?.message ?? "The request could not be completed");
  return payload.data;
}

export async function getDashboardSummary(signal?: AbortSignal) {
  return dashboardSummaryResponseSchema.parse(await apiRequest<unknown>("/dashboard/summary", {}, signal));
}

export async function getComplaints(filters: ComplaintListQuery, signal?: AbortSignal) {
  const query = new URLSearchParams();
  if (filters.search) query.set("search", filters.search);
  if (filters.status) query.set("status", filters.status);
  if (filters.priority) query.set("priority", filters.priority);
  if (filters.componentId) query.set("componentId", filters.componentId);
  if (filters.overdueOnly) query.set("overdueOnly", filters.overdueOnly);
  query.set("page", String(filters.page));
  query.set("pageSize", String(filters.pageSize));
  return complaintListResponseSchema.parse(await apiRequest<unknown>(`/complaints?${query.toString()}`, {}, signal));
}

export async function getComplaintDetail(trackingId: string, signal?: AbortSignal) {
  return complaintDetailResponseSchema.parse(await apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}`, {}, signal));
}

export async function getMergedComplaintSummary(trackingId: string, signal?: AbortSignal) {
  return mergedComplaintSummaryResponseSchema.parse(await apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/merge-status`, {}, signal));
}

export async function transitionComplaint(trackingId: string, input: ComplaintTransitionRequest) {
  const csrfToken = await getCsrfToken();
  const response = await apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/transitions`, {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(complaintTransitionRequestSchema.parse(input)),
  });
  return complaintTransitionResponseSchema.parse(response);
}

export async function addComplaintRemark(trackingId: string, input: ComplaintRemarkRequest) {
  const csrfToken = await getCsrfToken();
  const response = await apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/remarks`, {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(complaintRemarkRequestSchema.parse(input)),
  });
  return complaintRemarkResponseSchema.parse(response);
}

export async function getOwnershipOptions(trackingId: string, signal?: AbortSignal) {
  return ownershipComponentOptionsResponseSchema.parse(await apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/ownership-options`, {}, signal));
}

export async function delegateComplaint(trackingId: string, input: DelegateComplaintRequest) {
  const csrfToken = await getCsrfToken();
  return apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/delegate`, { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(delegateComplaintRequestSchema.parse(input)) });
}

export async function reassignComplaintTask(trackingId: string, taskId: string, resolverId: string) {
  const csrfToken = await getCsrfToken();
  return apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/tasks/${encodeURIComponent(taskId)}/reassign`, { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(reassignComplaintTaskRequestSchema.parse({ resolverId })) });
}

export async function forwardComplaint(trackingId: string, input: ForwardComplaintRequest) {
  const csrfToken = await getCsrfToken();
  return apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/forward`, { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(forwardComplaintRequestSchema.parse(input)) });
}

export async function escalateComplaint(trackingId: string) {
  const csrfToken = await getCsrfToken();
  return apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/escalate`, { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify({}) });
}

export async function shareComplaint(trackingId: string, input: ShareComplaintRequest) {
  const csrfToken = await getCsrfToken();
  return apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/share`, { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(shareComplaintRequestSchema.parse(input)) });
}

export async function getComplaintIdentity(trackingId: string, signal?: AbortSignal) {
  return complaintIdentityResponseSchema.parse(await apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/identity`, {}, signal));
}

export async function getCcmQueue(signal?: AbortSignal) {
  return ccmQueueResponseSchema.parse(await apiRequest<unknown>("/ccm/queue", {}, signal));
}

export async function getCcmMergeCandidates(trackingId: string, signal?: AbortSignal) {
  return ccmMergeCandidatesResponseSchema.parse(await apiRequest<unknown>(`/ccm/queue/${encodeURIComponent(trackingId)}/merge-candidates`, {}, signal));
}

export async function getCcmRoutedMetadata(signal?: AbortSignal) {
  return ccmRoutedMetadataResponseSchema.parse(await apiRequest<unknown>("/ccm/routed-metadata", {}, signal));
}

export async function setCcmPriority(trackingId: string, priority: "Low" | "Medium" | "High" | "Critical") {
  const csrfToken = await getCsrfToken();
  const response = await apiRequest<unknown>(`/ccm/queue/${encodeURIComponent(trackingId)}/triage`, {
    method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(ccmTriageRequestSchema.parse({ priority })),
  });
  return ccmTriageResponseSchema.parse(response);
}

export async function mergeComplaint(trackingId: string, survivorTrackingId: string) {
  const csrfToken = await getCsrfToken();
  const response = await apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/merge`, {
    method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(mergeComplaintRequestSchema.parse({ survivorTrackingId })),
  });
  return mergeComplaintResponseSchema.parse(response);
}

export async function getAttachmentDownloadUrl(trackingId: string, attachmentId: string) {
  return attachmentDownloadResponseSchema.parse(await apiRequest<unknown>(`/complaints/${encodeURIComponent(trackingId)}/attachments/${encodeURIComponent(attachmentId)}/download-url`));
}

export async function getSelectableComponents(category: Exclude<ComplaintCategory, "Not sure">) {
  return selectableComponentsResponseSchema.parse(await apiRequest<unknown>(`/components/selectable?category=${encodeURIComponent(category)}`));
}

export async function getComponentResolvers(componentId: string) {
  return componentResolversResponseSchema.parse(await apiRequest<unknown>(`/components/${encodeURIComponent(componentId)}/resolvers`));
}

export async function uploadAttachment(file: File): Promise<string> {
  const contentType = file.type || contentTypeFromName(file.name);
  const csrfToken = await getCsrfToken();
  const data = attachmentUploadResponseSchema.parse(await apiRequest<unknown>("/attachments/upload-url", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ fileName: file.name, contentType, sizeBytes: file.size }),
  }));

  const putResponse = await fetch(data.uploadUrl, { method: data.method, headers: data.headers, body: file });
  if (!putResponse.ok) throw new Error(`Couldn’t upload ${file.name}. Try again.`);

  const confirmToken = await getCsrfToken();
  const confirmed = attachmentConfirmResponseSchema.parse(await apiRequest<unknown>(`/attachments/${data.attachmentId}/confirm`, {
    method: "POST",
    headers: { "X-CSRF-Token": confirmToken },
    body: JSON.stringify({}),
  }));
  return confirmed.attachmentId;
}

function contentTypeFromName(fileName: string): string {
  const extension = fileName.toLowerCase().split(".").at(-1);
  if (extension === "pdf") return "application/pdf";
  if (extension === "png") return "image/png";
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return "application/octet-stream";
}

export async function submitComplaint(input: {
  category: ComplaintCategory;
  componentId: string | null;
  description: string;
  priorityHint: "Low" | "Medium" | "High" | "Critical" | null;
  isAnonymous: boolean;
  identityResolverId: string | null;
  anonymityAcknowledged: boolean;
  publicOptIn: boolean;
  flaggedAlreadyRaised: boolean;
  attachmentIds: string[];
}) {
  const csrfToken = await getCsrfToken();
  const result = await apiRequest<unknown>("/complaints", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(input),
  });
  return complaintSubmissionResponseSchema.parse(result);
}
