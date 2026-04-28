/**
 * Group Tracking & Communication Service
 * =======================================
 * خدمة تتبع أعضاء المجموعة والتواصل معهم
 */

import { Platform } from 'react-native';
import { getAccessToken, API_BASE } from './api';
import { getLastPosition } from './locationTracking';

// Types
export interface GroupMember {
  id: string;
  name: string;
  phone?: string;
  avatar?: string;
  location?: {
    lat: number;
    lng: number;
    accuracy: number;
    timestamp: number;
    floor?: number;
  };
  isOnline: boolean;
  lastSeen: number;
  isTracking: boolean;
  status: 'waiting' | 'arrived' | 'in-transit';
}

export interface Group {
  id: string;
  name: string;
  code: string;
  createdBy: string;
  createdAt: number;
  members: GroupMember[];
  meetingPoint?: {
    lat: number;
    lng: number;
    name: string;
  };
}

export interface GroupMessage {
  id: string;
  senderId: string;
  senderName: string;
  type: 'text' | 'voice' | 'location' | 'route' | 'emergency';
  content: string;
  timestamp: number;
  isRead: boolean;
}

// State
let currentGroup: Group | null = null;
let currentUserId: string | null = null;
let updateInterval: NodeJS.Timeout | null = null;
let memberCallbacks: ((members: GroupMember[]) => void)[] = [];
let messageCallbacks: ((message: GroupMessage) => void)[] = [];
let isSharingLocation = false;

// Constants
const UPDATE_INTERVAL = 5000; // 5 seconds
const OFFLINE_THRESHOLD = 60000; // 1 minute

/**
 * Generate random group code
 */
function generateGroupCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Create a new group
 */
export async function createGroup(name: string): Promise<Group | null> {
  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const response = await fetch(`${API_BASE}/groups`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        code: generateGroupCode(),
      }),
    });

    if (!response.ok) throw new Error('Failed to create group');

    const group = await response.json();
    currentGroup = group;
    startLocationSharing();
    return group;
  } catch (error) {
    console.error('Error creating group:', error);
    return null;
  }
}

/**
 * Join group by code
 */
export async function joinGroup(code: string): Promise<Group | null> {
  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const response = await fetch(`${API_BASE}/groups/join`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code: code.toUpperCase() }),
    });

    if (!response.ok) throw new Error('Failed to join group');

    const group = await response.json();
    currentGroup = group;
    startLocationSharing();
    return group;
  } catch (error) {
    console.error('Error joining group:', error);
    return null;
  }
}

/**
 * Leave current group
 */
export async function leaveGroup(): Promise<boolean> {
  if (!currentGroup) return false;

  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Not authenticated');

    await fetch(`${API_BASE}/groups/${currentGroup.id}/leave`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    stopLocationSharing();
    currentGroup = null;
    return true;
  } catch (error) {
    console.error('Error leaving group:', error);
    return false;
  }
}

/**
 * Get group info
 */
export function getCurrentGroup(): Group | null {
  return currentGroup;
}

/**
 * Set meeting point
 */
export async function setMeetingPoint(
  lat: number,
  lng: number,
  name: string
): Promise<boolean> {
  if (!currentGroup) return false;

  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const response = await fetch(`${API_BASE}/groups/${currentGroup.id}/meeting-point`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ lat, lng, name }),
    });

    if (!response.ok) throw new Error('Failed to set meeting point');

    currentGroup.meetingPoint = { lat, lng, name };
    return true;
  } catch (error) {
    console.error('Error setting meeting point:', error);
    return false;
  }
}

/**
 * Start location sharing
 */
function startLocationSharing(): void {
  if (isSharingLocation) return;

  isSharingLocation = true;

  // Update location periodically
  updateInterval = setInterval(async () => {
    await updateMyLocation();
    await fetchGroupMembers();
  }, UPDATE_INTERVAL);

  // Initial update
  updateMyLocation();
  fetchGroupMembers();
}

/**
 * Stop location sharing
 */
function stopLocationSharing(): void {
  isSharingLocation = false;

  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }
}

/**
 * Update my location to server
 */
async function updateMyLocation(): Promise<void> {
  if (!currentGroup) return;

  const position = getLastPosition();
  if (!position) return;

  try {
    const token = await getAccessToken();
    if (!token) return;

    await fetch(`${API_BASE}/groups/${currentGroup.id}/location`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: position.timestamp,
      }),
    });
  } catch (error) {
    console.error('Error updating location:', error);
  }
}

/**
 * Fetch group members
 */
async function fetchGroupMembers(): Promise<void> {
  if (!currentGroup) return;

  try {
    const token = await getAccessToken();
    if (!token) return;

    const response = await fetch(`${API_BASE}/groups/${currentGroup.id}/members`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) throw new Error('Failed to fetch members');

    const members: GroupMember[] = await response.json();

    // Update online status
    const now = Date.now();
    members.forEach((member) => {
      member.isOnline = now - member.lastSeen < OFFLINE_THRESHOLD;
    });

    currentGroup.members = members;
    notifyMemberUpdate(members);
  } catch (error) {
    console.error('Error fetching members:', error);
  }
}

/**
 * Send text message
 */
export async function sendMessage(content: string): Promise<boolean> {
  if (!currentGroup) return false;

  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const response = await fetch(`${API_BASE}/groups/${currentGroup.id}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'text',
        content,
      }),
    });

    return response.ok;
  } catch (error) {
    console.error('Error sending message:', error);
    return false;
  }
}

/**
 * Send emergency alert
 */
export async function sendEmergencyAlert(): Promise<boolean> {
  if (!currentGroup) return false;

  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const position = getLastPosition();

    const response = await fetch(`${API_BASE}/groups/${currentGroup.id}/emergency`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        lat: position?.coords.latitude,
        lng: position?.coords.longitude,
        timestamp: Date.now(),
      }),
    });

    return response.ok;
  } catch (error) {
    console.error('Error sending emergency alert:', error);
    return false;
  }
}

/**
 * Share my location
 */
export async function shareMyLocation(): Promise<boolean> {
  if (!currentGroup) return false;

  const position = getLastPosition();
  if (!position) return false;

  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const response = await fetch(`${API_BASE}/groups/${currentGroup.id}/share-location`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      }),
    });

    return response.ok;
  } catch (error) {
    console.error('Error sharing location:', error);
    return false;
  }
}

/**
 * Subscribe to member updates
 */
export function onMembersUpdate(callback: (members: GroupMember[]) => void): () => void {
  memberCallbacks.push(callback);
  return () => {
    memberCallbacks = memberCallbacks.filter((cb) => cb !== callback);
  };
}

/**
 * Subscribe to messages
 */
export function onNewMessage(callback: (message: GroupMessage) => void): () => void {
  messageCallbacks.push(callback);
  return () => {
    messageCallbacks = messageCallbacks.filter((cb) => cb !== callback);
  };
}

/**
 * Get member by ID
 */
export function getMemberById(memberId: string): GroupMember | undefined {
  return currentGroup?.members.find((m) => m.id === memberId);
}

/**
 * Check if everyone arrived
 */
export function checkEveryoneArrived(): boolean {
  if (!currentGroup || currentGroup.members.length === 0) return false;
  return currentGroup.members.every((m) => m.status === 'arrived');
}

/**
 * Update my status
 */
export async function updateMyStatus(status: 'waiting' | 'arrived' | 'in-transit'): Promise<boolean> {
  if (!currentGroup) return false;

  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const response = await fetch(`${API_BASE}/groups/${currentGroup.id}/status`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status }),
    });

    return response.ok;
  } catch (error) {
    console.error('Error updating status:', error);
    return false;
  }
}

// Internal: Notify member callbacks
function notifyMemberUpdate(members: GroupMember[]): void {
  memberCallbacks.forEach((callback) => {
    try {
      callback(members);
    } catch (error) {
      console.error('Error in member callback:', error);
    }
  });
}

// Internal: Notify message callbacks
function notifyNewMessage(message: GroupMessage): void {
  messageCallbacks.forEach((callback) => {
    try {
      callback(message);
    } catch (error) {
      console.error('Error in message callback:', error);
    }
  });
}
