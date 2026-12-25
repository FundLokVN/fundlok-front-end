"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import type { ApiError } from "@/lib/types";
import {
  adminBlogService,
  type BlogKeywordUsage,
  type BlogMediaConfirm,
  type BlogPostDetail,
  type BlogPostList,
  type BlogPostListParams,
  type BlogPostUpdatePayload,
  type BlogSeoAssistantStatus,
  type BlogSeoSuggestionRequest,
  type BlogSeoSuggestions,
  type BlogSitemapSubmitResult,
} from "@/services/admin-blog.service";

// Posts are shared by every admin, so the keys carry no admin id.
export const adminBlogKeys = {
  all: ["admin-blog"] as const,
  lists: () => [...adminBlogKeys.all, "list"] as const,
  list: (params: BlogPostListParams) =>
    [...adminBlogKeys.lists(), params] as const,
  detail: (id: string) => [...adminBlogKeys.all, "detail", id] as const,
  version: (id: string, version: number) =>
    [...adminBlogKeys.all, "version", id, version] as const,
  keywordUsage: (keyword: string, excludeId: string) =>
    [...adminBlogKeys.all, "keyword-usage", keyword, excludeId] as const,
  // Per signed-in admin on the backend, but a session is one admin.
  seoAssistant: () => [...adminBlogKeys.all, "seo-assistant"] as const,
};

/** Whether this admin's editor shows "Suggest SEO" (off until switched on). */
export function useBlogSeoAssistant() {
  return useQuery<BlogSeoAssistantStatus, ApiError>({
    queryKey: adminBlogKeys.seoAssistant(),
    queryFn: () => adminBlogService.seoAssistantStatus(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

/** Claude's suggestions for the draft on screen. Nothing is cached or saved. */
export function useSuggestBlogSeo() {
  return useMutation<BlogSeoSuggestions, ApiError, BlogSeoSuggestionRequest>({
    mutationFn: (draft) => adminBlogService.suggestSeo(draft),
  });
}

/** Ask Google to re-read the sitemap. Best effort: nothing waits on it. */
export function useSubmitBlogSitemap() {
  return useMutation<BlogSitemapSubmitResult, ApiError, void>({
    mutationFn: () => adminBlogService.submitSitemap(),
  });
}

export function useBlogKeywordUsage(keyword: string, excludeId: string) {
  const trimmed = keyword.trim();
  return useQuery<BlogKeywordUsage, ApiError>({
    queryKey: adminBlogKeys.keywordUsage(
      trimmed.toLocaleLowerCase("vi"),
      excludeId,
    ),
    queryFn: () => adminBlogService.keywordUsage(trimmed, excludeId),
    enabled: trimmed.length > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}

/** A write answered with the post: cache it and refresh every list. */
function storePost(queryClient: QueryClient, post: BlogPostDetail) {
  queryClient.setQueryData(adminBlogKeys.detail(post.id), post);
  void queryClient.invalidateQueries({ queryKey: adminBlogKeys.lists() });
}

export function useAdminBlogPosts(params: BlogPostListParams) {
  return useQuery<BlogPostList, ApiError>({
    queryKey: adminBlogKeys.list(params),
    queryFn: () => adminBlogService.list(params),
    // Paging and filtering keep the old rows on screen until the new ones land.
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useAdminBlogPost(id: string) {
  return useQuery<BlogPostDetail, ApiError>({
    queryKey: adminBlogKeys.detail(id),
    queryFn: () => adminBlogService.get(id),
    // The editor keeps its own draft once loaded (local form state), so a
    // background refetch would only bump the version under it and turn the
    // next save into a self-inflicted 409. Writes update the cache instead.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
    enabled: !!id,
  });
}

/**
 * The saved post as it was at `version`, or null once it has moved on. Apart
 * from the editor's own copy above, which must not be filled from elsewhere.
 */
export function useBlogPostVersion(id: string, version: number) {
  return useQuery<BlogPostDetail | null, ApiError>({
    queryKey: adminBlogKeys.version(id, version),
    queryFn: async () => {
      const post = await adminBlogService.get(id);
      return post.version === version ? post : null;
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export function useCreateBlogPost() {
  const queryClient = useQueryClient();
  return useMutation<BlogPostDetail, ApiError, string>({
    mutationFn: (title) => adminBlogService.create(title),
    onSuccess: (post) => storePost(queryClient, post),
  });
}

export function useUpdateBlogPost(id: string) {
  const queryClient = useQueryClient();
  return useMutation<BlogPostDetail, ApiError, BlogPostUpdatePayload>({
    mutationFn: (payload) => adminBlogService.update(id, payload),
    onSuccess: (post) => storePost(queryClient, post),
  });
}

/** `proposalId`: the Ask FundLok card this confirms, when it is one. */
export function usePublishBlogPost(id: string, proposalId?: string) {
  const queryClient = useQueryClient();
  return useMutation<BlogPostDetail, ApiError, number>({
    mutationFn: (version) => adminBlogService.publish(id, version, proposalId),
    onSuccess: (post) => storePost(queryClient, post),
  });
}

export function useUnpublishBlogPost(id: string, proposalId?: string) {
  const queryClient = useQueryClient();
  return useMutation<BlogPostDetail, ApiError, number>({
    mutationFn: (version) =>
      adminBlogService.unpublish(id, version, proposalId),
    onSuccess: (post) => storePost(queryClient, post),
  });
}

export function useDeleteBlogPost(id: string) {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, void>({
    mutationFn: () => adminBlogService.remove(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: adminBlogKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: adminBlogKeys.lists() });
    },
  });
}

export interface BlogImageUpload {
  file: File;
  onProgress?: (percent: number) => void;
}

/** Uploads one image (cover or inline); resolves with its public URL. */
export function useUploadBlogImage() {
  return useMutation<BlogMediaConfirm, ApiError, BlogImageUpload>({
    mutationFn: ({ file, onProgress }) =>
      adminBlogService.uploadImage(file, onProgress),
  });
}
