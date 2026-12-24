"use client";

import { useEffect, useRef, useState } from "react";
import { isPrivateCvPortraitUrl } from "@/lib/cv-photo-studio";
import { refreshSessionSingleFlight } from "@/lib/store";

/**
 * Fetches a verified private CV portrait (/api/cvs/{id}/portrait/{key}) with Bearer JWT
 * and returns a Blob. Strictly refuses to attach Authorization to any external or unverified URL.
 */
export async function fetchAuthorizedPortraitBlob(url, session, signal) {
  if (!isPrivateCvPortraitUrl(url)) {
    throw new Error("Đường dẫn ảnh không thuộc hệ thống.");
  }
  const token = session?.accessToken;
  if (!token) {
    throw new Error("Cần đăng nhập để xem ảnh hồ sơ CV.");
  }

  const doFetch = (accessToken) =>
    fetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal,
    });

  let res = await doFetch(token);
  if (res.status === 401 && !signal?.aborted) {
    const renewed = await refreshSessionSingleFlight(token);
    if (renewed && !signal?.aborted) {
      res = await doFetch(renewed);
    }
  }
  if (!res.ok) {
    throw new Error(`Không thể tải ảnh CV (HTTP ${res.status}).`);
  }
  return res.blob();
}

/**
 * Resolves any CV avatarUrl into a displayable <img> src:
 * - Private CV portrait (/api/cvs/{id}/portrait/{key}): fetches with Bearer JWT -> ephemeral objectURL,
 *   cancels stale requests, and revokes objectURL cleanly on change/unmount/logout.
 * - Public avatar (/api/users/{id}/avatar/{key}) or local preview blob: passes through without Authorization.
 */
export function useAuthorizedPortraitUrl(avatarUrl, session) {
  const token = session?.accessToken || "";
  const isPrivate = isPrivateCvPortraitUrl(avatarUrl);

  const [resolved, setResolved] = useState({ forUrl: "", src: "", loading: false, error: "" });
  const objectUrlRef = useRef("");
  const seqRef = useRef(0);

  useEffect(() => {
    const revokeCurrent = () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = "";
      }
    };

    if (!isPrivate || !avatarUrl || !token) {
      revokeCurrent();
      return undefined;
    }

    const seq = ++seqRef.current;
    const controller = new AbortController();

    fetchAuthorizedPortraitBlob(avatarUrl, { accessToken: token }, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted || seq !== seqRef.current) return;
        const nextObjUrl = URL.createObjectURL(blob);
        revokeCurrent();
        objectUrlRef.current = nextObjUrl;
        setResolved({ forUrl: avatarUrl, src: nextObjUrl, loading: false, error: "" });
      })
      .catch((err) => {
        if (controller.signal.aborted || seq !== seqRef.current) return;
        revokeCurrent();
        setResolved({ forUrl: avatarUrl, src: "", loading: false, error: err?.message || "Không tải được ảnh." });
      });

    return () => {
      controller.abort();
      revokeCurrent();
    };
  }, [avatarUrl, isPrivate, token]);

  if (!avatarUrl) {
    return { src: "", loading: false, error: "" };
  }
  if (!isPrivate) {
    return { src: avatarUrl, loading: false, error: "" };
  }
  if (!token) {
    return { src: "", loading: false, error: "" };
  }
  if (resolved.forUrl === avatarUrl) {
    return { src: resolved.src, loading: false, error: resolved.error };
  }
  return { src: "", loading: true, error: "" };
}
