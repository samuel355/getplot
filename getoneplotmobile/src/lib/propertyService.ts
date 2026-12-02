import { supabase } from './supabase';
import type { Property } from '../types/property';
import * as FileSystem from 'expo-file-system/legacy';

export async function fetchUserProperties(userId: string) {
  const { data, error } = await supabase
    .from('properties')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data as Property[];
}

export async function deleteProperty(propertyId: string) {
  const { error } = await supabase
    .from('properties')
    .delete()
    .eq('id', propertyId);

  if (error) throw error;
  return true;
}

export async function saveProperty(property: Partial<Property>, userId: string) {
  const isEditing = !!property.id;

  const payload: Partial<Property> & { updated_at: string } = {
    ...property,
    updated_at: new Date().toISOString(),
  };
  if (!isEditing || !property.user_id) {
    payload.user_id = userId;
  }

  if (isEditing) {
    const { data, error } = await supabase
      .from('properties')
      .update(payload)
      .eq('id', property.id)
      .select()
      .single();

    if (error) throw error;

    // Invalidate server cache for this property and lists
    try {
      const apiURL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiURL}/api/cache/clear`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: `property:detail:${property.id}`, usePattern: false }),
      });
      await fetch(`${apiURL}/api/cache/clear`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'properties:list:*', usePattern: true }),
      });
    } catch (e) {
      console.warn('Failed to clear cache after property update', e);
    }

    return data as Property;
  } else {
    const { data, error } = await supabase
      .from('properties')
      .insert([{ ...payload, status: 'pending' }])
      .select()
      .single();

    if (error) throw error;

    // Invalidate cache after new property
    try {
      const apiURL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiURL}/api/cache/clear`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'properties:list:*', usePattern: true }),
      });
    } catch (e) {
      console.warn('Failed to clear cache after new property', e);
    }

    return data as Property;
  }
}

export async function uploadPropertyImages(images: { uri: string }[]) {
  const uploadedUrls: string[] = [];

  for (const img of images) {
    // If it's already a URL, skip upload
    if (img.uri.startsWith('http')) {
      uploadedUrls.push(img.uri);
      continue;
    }

    const extension = img.uri.split("?")[0].split(".").pop()?.toLowerCase() || "jpg";
    const ext = extension === "jpg" ? "jpeg" : extension;
    const path = `${Date.now()}-${Math.random().toString(36).substring(7)}.${extension}`;
    const contentType = `image/${ext}`;
    const base64 = await FileSystem.readAsStringAsync(img.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (!base64) {
      throw new Error('Could not read selected image.');
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    const { error } = await supabase.storage
      .from("houseListingImages")
      .upload(path, bytes.buffer, {
        contentType,
        upsert: false,
      });

    if (error) throw error;

    // Construct the public URL (replace with your actual project URL)
    const { data: urlData } = supabase.storage
      .from('houseListingImages')
      .getPublicUrl(path);

    if (urlData) {
      uploadedUrls.push(urlData.publicUrl);
    }
  }

  return uploadedUrls;
}
