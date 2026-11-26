import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ComplaintListQuery, ComplaintRemarkRequest, ComplaintTransitionRequest, DelegateComplaintRequest, ForwardComplaintRequest, ShareComplaintRequest } from "@cmp3/shared";
import { addComplaintRemark, delegateComplaint, escalateComplaint, forwardComplaint, getAttachmentDownloadUrl, getComplaintDetail, getComplaintIdentity, getComplaints, getDashboardSummary, getOwnershipOptions, reassignComplaintTask, shareComplaint, transitionComplaint, getCcmQueue, getCcmMergeCandidates, getCcmRoutedMetadata, setCcmPriority, mergeComplaint, getMergedComplaintSummary } from "../api/complaints";

export const complaintKeys = {
  all: ["complaints"] as const,
  lists: () => [...complaintKeys.all, "list"] as const,
  list: (filters: ComplaintListQuery) => [...complaintKeys.lists(), filters] as const,
  detail: (trackingId: string) => [...complaintKeys.all, "detail", trackingId] as const,
  identity: (trackingId: string) => [...complaintKeys.all, "identity", trackingId] as const,
  ownershipOptions: (trackingId: string) => [...complaintKeys.all, "ownership-options", trackingId] as const,
  dashboard: () => ["dashboard", "summary"] as const,
  ccmQueue: () => ["ccm", "queue"] as const,
  ccmCandidates: (trackingId: string) => ["ccm", "merge-candidates", trackingId] as const,
  ccmRoutedMetadata: () => ["ccm", "routed-metadata"] as const,
  mergedSummary: (trackingId: string) => ["complaints", "merge-summary", trackingId] as const,
};

export function useMergedComplaintSummary(trackingId: string) {
  return useQuery({ queryKey: complaintKeys.mergedSummary(trackingId), queryFn: ({ signal }) => getMergedComplaintSummary(trackingId, signal), enabled: trackingId.length > 0 });
}

export function useCcmQueue() {
  return useQuery({ queryKey: complaintKeys.ccmQueue(), queryFn: ({ signal }) => getCcmQueue(signal) });
}

export function useCcmMergeCandidates(trackingId: string, enabled: boolean) {
  return useQuery({ queryKey: complaintKeys.ccmCandidates(trackingId), queryFn: ({ signal }) => getCcmMergeCandidates(trackingId, signal), enabled: enabled && trackingId.length > 0 });
}

export function useCcmRoutedMetadata() {
  return useQuery({ queryKey: complaintKeys.ccmRoutedMetadata(), queryFn: ({ signal }) => getCcmRoutedMetadata(signal) });
}

function useCcmMutation<TInput>(mutationFn: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.ccmQueue() }),
        queryClient.invalidateQueries({ queryKey: ["ccm", "merge-candidates"] }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.ccmRoutedMetadata() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.dashboard() }),
      ]);
    },
  });
}

export function useSetCcmPriority(trackingId: string) {
  return useCcmMutation<{ priority: "Low" | "Medium" | "High" | "Critical" }>(({ priority }) => setCcmPriority(trackingId, priority));
}

export function useMergeComplaint(trackingId: string) {
  return useCcmMutation<{ survivorTrackingId: string }>(({ survivorTrackingId }) => mergeComplaint(trackingId, survivorTrackingId));
}

export function useCcmForwardComplaint(trackingId: string) {
  return useCcmMutation<ForwardComplaintRequest>((input) => forwardComplaint(trackingId, input));
}

export function useCcmTransitionComplaint(trackingId: string) {
  return useCcmMutation<ComplaintTransitionRequest>((input) => transitionComplaint(trackingId, input));
}

export function useDashboardSummary() {
  return useQuery({
    queryKey: complaintKeys.dashboard(),
    queryFn: ({ signal }) => getDashboardSummary(signal),
  });
}

export function useComplaints(filters: ComplaintListQuery, enabled = true) {
  return useQuery({
    queryKey: complaintKeys.list(filters),
    queryFn: ({ signal }) => getComplaints(filters, signal),
    enabled,
  });
}

export function useComplaintDetail(trackingId: string) {
  return useQuery({
    queryKey: complaintKeys.detail(trackingId),
    queryFn: ({ signal }) => getComplaintDetail(trackingId, signal),
    enabled: trackingId.length > 0,
  });
}

export function useComplaintIdentity(trackingId: string, enabled: boolean) {
  return useQuery({
    queryKey: complaintKeys.identity(trackingId),
    queryFn: ({ signal }) => getComplaintIdentity(trackingId, signal),
    enabled: enabled && trackingId.length > 0,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}

export function useOwnershipOptions(trackingId: string, enabled: boolean) {
  return useQuery({
    queryKey: complaintKeys.ownershipOptions(trackingId),
    queryFn: ({ signal }) => getOwnershipOptions(trackingId, signal),
    enabled: enabled && trackingId.length > 0,
  });
}

function useOwnershipMutation<TInput>(trackingId: string, mutationFn: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.dashboard() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.ownershipOptions(trackingId) }),
      ]);
    },
  });
}

export function useDelegateComplaint(trackingId: string) {
  return useOwnershipMutation<DelegateComplaintRequest>(trackingId, (input) => delegateComplaint(trackingId, input));
}

export function useReassignComplaintTask(trackingId: string) {
  return useOwnershipMutation<{ taskId: string; resolverId: string }>(trackingId, ({ taskId, resolverId }) => reassignComplaintTask(trackingId, taskId, resolverId));
}

export function useForwardComplaint(trackingId: string) {
  return useOwnershipMutation<ForwardComplaintRequest>(trackingId, (input) => forwardComplaint(trackingId, input));
}

export function useEscalateComplaint(trackingId: string) {
  return useOwnershipMutation<void>(trackingId, () => escalateComplaint(trackingId));
}

export function useShareComplaint(trackingId: string) {
  return useOwnershipMutation<ShareComplaintRequest>(trackingId, (input) => shareComplaint(trackingId, input));
}

export function useAttachmentDownload() {
  return useMutation({
    mutationFn: ({ trackingId, attachmentId }: { trackingId: string; attachmentId: string }) =>
      getAttachmentDownloadUrl(trackingId, attachmentId),
  });
}

export function useComplaintTransition(trackingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ComplaintTransitionRequest) => transitionComplaint(trackingId, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.dashboard() }),
      ]);
    },
  });
}

export function useAddComplaintRemark(trackingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ComplaintRemarkRequest) => addComplaintRemark(trackingId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) });
    },
  });
}
