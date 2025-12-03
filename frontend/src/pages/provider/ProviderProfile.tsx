import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GripVertical, Star, Upload, Award, CheckCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import api from '@/lib/api';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { AlertCircle } from 'lucide-react';
import { getToken, persistSession } from '@/lib/session';
import { Separator } from '@/components/ui/separator';
const serviceCategories: string[] = [
  'Electrician',
  'Plumber',
  'AC Repair / Technician',
  'Cleaner / Home Cleaning',
  'Carpenter',
  'Painter',
  'Appliance Repair',
  'Pest Control',
  'Car / Bike Mechanic',
  'Salon / Beauty Services',
  'Home Tutor / Coaching',
  'Laundry / Dry Cleaning',
  'Movers & Packers',
  'Computer / Laptop Repair',
  'Security Services / Guards',
  'Tailoring / Stitching Services',
  'Photography / Videography',
  'Plumbing & Sanitation',
  'Event Planning / Decoration',
  'Other Services',
];

export const ProviderProfile = () => {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState<any>({});
  const [newPhotoUrl, setNewPhotoUrl] = useState(''); // kept for backward-compat but unused in upload flow
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [reorderMode, setReorderMode] = useState(false);
  const [newPhotoFile, setNewPhotoFile] = useState<File | null>(null);
  const [uploadPct, setUploadPct] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [uploadAbort, setUploadAbort] = useState<AbortController | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reviewSummary, setReviewSummary] = useState({ averageRating: 0, totalReviews: 0 });

  useEffect(() => {
    fetchProfile();
    fetchReviews();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data } = await api.get('/api/provider/profile');
      const prof = data?.data || data;
      setProfile(prof);
      setFormData(prof);
    } catch (error) {
      console.error('Error fetching profile:', error);
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      setReviewsLoading(true);
      const { data } = await api.get('/api/provider/profile/reviews');
      const payload = data?.data || data;
      const reviewList = Array.isArray(payload?.reviews) ? payload.reviews : [];
      setReviews(reviewList);
      setReviewSummary({
        averageRating: typeof payload?.averageRating === 'number' ? payload.averageRating : 0,
        totalReviews: typeof payload?.totalReviews === 'number' ? payload.totalReviews : reviewList.length,
      });
      setReviewsError(null);
    } catch (error) {
      console.error('Error fetching reviews:', error);
      setReviews([]);
      setReviewSummary({ averageRating: 0, totalReviews: 0 });
      setReviewsError('Failed to load recent feedback');
    } finally {
      setReviewsLoading(false);
    }
  };

  const handleUpdate = async () => {
    try {
      const { data } = await api.put('/api/provider/profile', formData);
      const updated = data?.data || data;
      setProfile(updated);
      // keep local copy in sync if stored
      const existingToken = getToken('provider') || getToken();
      if (existingToken) {
        persistSession('provider', updated, existingToken);
      }
      setEditing(false);
      toast.success('Profile updated successfully');
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('Failed to update profile');
    }
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData({ ...formData, [field]: value });
  };

  const ensureGalleryArrays = () => {
    if (!Array.isArray(formData.gallery)) {
      formData.gallery = [];
    }
    if (!Array.isArray(formData.galleryCaptions)) {
      formData.galleryCaptions = [];
    }
  };

  const handleAddPhoto = async () => {
    try {
      if (!newPhotoFile) return;
      setUploading(true);
      setUploadPct(0);
      const controller = new AbortController();
      setUploadAbort(controller);
      const fd = new FormData();
      fd.append('image', newPhotoFile);
      const { data } = await api.post('/api/provider/gallery/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        signal: controller.signal as any,
        onUploadProgress: (e: ProgressEvent) => {
          if ((e as any).total) {
            const pct = Math.round(((e as any).loaded / (e as any).total) * 100);
            setUploadPct(pct);
          }
        }
      });
      const url = data?.data?.url || data?.url;
      if (!url) throw new Error('Upload failed');
      ensureGalleryArrays();
      const nextGallery = [...(formData.gallery || []), url];
      const nextCaptions = [...(formData.galleryCaptions || []), newPhotoCaption.trim() || ''];
      // Persist immediately
      const res = await api.put('/api/provider/profile', { gallery: nextGallery, galleryCaptions: nextCaptions });
      const updated = res.data?.data || res.data;
      setProfile(updated);
      setFormData(updated);
      setNewPhotoFile(null);
      setNewPhotoCaption('');
      toast.success('Photo added to gallery');
    } catch (e: any) {
      console.error('Add photo failed', e);
      if (e?.name === 'CanceledError') {
        toast.message('Upload canceled');
      } else {
        toast.error(e?.response?.data?.message || e?.message || 'Failed to add photo');
      }
    } finally {
      setUploading(false);
      setUploadAbort(null);
      setUploadPct(0);
    }
  };

  const handleRemovePhoto = (idx: number) => {
    ensureGalleryArrays();
    const url = formData.gallery?.[idx];
    const nextGallery = formData.gallery.filter((_: any, i: number) => i !== idx);
    const nextCaptions = formData.galleryCaptions.filter((_: any, i: number) => i !== idx);
    setFormData({ ...formData, gallery: nextGallery, galleryCaptions: nextCaptions });
    // Persist removal immediately via delete endpoint
    api.delete('/api/provider/gallery', { data: { url } })
      .then((res) => {
        const updated = res.data?.data || res.data;
        setProfile(updated);
        setFormData(updated);
        toast.success('Photo removed');
      })
      .catch((e) => {
        console.error('Remove photo failed', e);
        toast.error(e?.response?.data?.message || 'Failed to remove photo');
      });
  };

  const handleReorder = (from: number, to: number) => {
    if (from === to) return;
    ensureGalleryArrays();
    const g = [...formData.gallery];
    const c = [...formData.galleryCaptions];
    const [movedImg] = g.splice(from, 1);
    const [movedCap] = c.splice(from, 1);
    g.splice(to, 0, movedImg);
    c.splice(to, 0, movedCap ?? '');
    setFormData({ ...formData, gallery: g, galleryCaptions: c });
  };

  const formatDate = (value: unknown) => {
    if (!value) return 'N/A';
    const date = new Date(value as string);
    if (Number.isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const averageRatingValue = (() => {
    if (Number.isFinite(reviewSummary.averageRating) && reviewSummary.averageRating > 0) {
      return reviewSummary.averageRating;
    }
    const raw = typeof profile?.rating === 'number' ? profile.rating : parseFloat(profile?.rating || '0');
    return Number.isFinite(raw) ? raw : 0;
  })();
  const averageRatingDisplay = Number.isFinite(averageRatingValue) ? averageRatingValue.toFixed(1) : '0.0';

  const GalleryThumb = ({ src, alt }: { src: string; alt: string }) => {
    const [loaded, setLoaded] = useState(false);
    return (
      <div className="relative overflow-hidden rounded group transition-shadow duration-200 ease-out hover:shadow-md">
        <img
          src={src}
          alt={alt}
          className="w-full h-32 object-cover rounded transform transition-transform duration-200 ease-out group-hover:scale-105"
          loading="lazy"
          onLoad={() => setLoaded(true)}
          style={{ opacity: loaded ? 1 : 0 }}
        />
        {!loaded && (
          <div className="absolute inset-0">
            <Skeleton className="h-full w-full rounded" />
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Profile & Settings</h1>
          <p className="text-muted-foreground">Manage your professional profile</p>
        </div>
        {!editing ? (
          <Button onClick={() => setEditing(true)}>Edit Profile</Button>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => {
              setEditing(false);
              setFormData(profile);
            }}>Cancel</Button>
            <Button onClick={handleUpdate}>Save Changes</Button>
          </div>
        )}
      </div>

      {/* Profile Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
          <CardDescription>Your basic profile details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-6">
            <Avatar className="h-24 w-24">
              <AvatarImage src={profile?.avatar} />
              <AvatarFallback className="text-2xl">
                {profile?.name?.split(' ').map((n: string) => n[0]).join('')}
              </AvatarFallback>
            </Avatar>
            {editing && (
              <Button variant="outline">
                <Upload className="h-4 w-4 mr-2" />
                Upload Photo
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Full Name</Label>
              {editing ? (
                <Input
                  value={formData.name || ''}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                />
              ) : (
                <p className="text-sm">{profile?.name}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Email</Label>
              <p className="text-sm text-muted-foreground">{profile?.email}</p>
            </div>

            <div className="space-y-2">
              <Label>Phone Number</Label>
              {editing ? (
                <Input
                  value={formData.phone || ''}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                />
              ) : (
                <p className="text-sm">{profile?.phone}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Service Category</Label>
              {editing ? (
                <Select value={formData.category} onValueChange={(v) => handleInputChange('category', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {serviceCategories.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm">{profile?.category}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Shop Name</Label>
              {editing ? (
                <Input
                  value={formData.shopName || ''}
                  onChange={(e) => handleInputChange('shopName', e.target.value)}
                />
              ) : (
                <p className="text-sm">{profile?.shopName || 'Not provided'}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Address</Label>
              {editing ? (
                <Input
                  value={formData.address || ''}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                />
              ) : (
                <p className="text-sm">{profile?.address || 'Not provided'}</p>
              )}
            </div>
          </div>

          {(editing || profile?.specialization) && (
            <div className="space-y-2">
              <Label>Specialization</Label>
              {editing ? (
                <Textarea
                  value={formData.specialization || ''}
                  onChange={(e) => handleInputChange('specialization', e.target.value)}
                  placeholder="Describe your specializations..."
                  rows={3}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{profile?.specialization}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Work Gallery Management */}
      <Card>
        <CardHeader>
          <CardTitle>Work Gallery</CardTitle>
          <CardDescription>Showcase your past work with photos</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {editing && (
            <div className="flex items-center gap-3">
              <Switch checked={reorderMode} onCheckedChange={setReorderMode} id="reorder-mode" />
              <label htmlFor="reorder-mode" className="text-sm text-muted-foreground">
                Reorder mode (drag cards to reorder)
              </label>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label>Upload Image</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => setNewPhotoFile(e.target.files?.[0] || null)}
                disabled={uploading || (Array.isArray(formData.gallery) && formData.gallery.length >= 20)}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Caption (optional)</Label>
              <Input
                placeholder="e.g., Kitchen sink replacement"
                value={newPhotoCaption}
                onChange={(e) => setNewPhotoCaption(e.target.value)}
                disabled={uploading}
              />
            </div>
            <div className="md:col-span-3 space-y-2">
              <div className="flex items-center gap-3">
                <Button type="button" onClick={handleAddPhoto} disabled={!newPhotoFile || uploading || (Array.isArray(formData.gallery) && formData.gallery.length >= 20)}>
                  {uploading ? 'Uploading…' : 'Add Photo'}
                </Button>
                {uploading && (
                  <Button type="button" variant="outline" onClick={() => uploadAbort?.abort()}>Cancel</Button>
                )}
              </div>
              {uploading && (
                <div className="max-w-md">
                  <Progress value={uploadPct} />
                  <div className="mt-1 text-xs text-muted-foreground">{uploadPct}%</div>
                </div>
              )}
            </div>
          </div>

          <div className="text-sm text-muted-foreground">{Array.isArray(formData.gallery) ? formData.gallery.length : 0}/20 photos</div>
          {Array.isArray(formData.gallery) && formData.gallery.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {formData.gallery.map((src: string, idx: number) => (
                <div
                  key={idx}
                  className={`border rounded-lg p-2 space-y-2 ${dragIndex === idx ? 'ring-2 ring-primary' : ''}`}
                  draggable={editing && reorderMode}
                  onDragStart={() => reorderMode && setDragIndex(idx)}
                  onDragOver={(e) => reorderMode && e.preventDefault()}
                  onDrop={() => { if (reorderMode && dragIndex !== null) { handleReorder(dragIndex, idx); setDragIndex(null); } }}
                  onDragEnd={() => setDragIndex(null)}
                >
                  {reorderMode && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <GripVertical className="h-4 w-4" />
                      <span className="text-xs">Drag to reorder</span>
                    </div>
                  )}
                  <GalleryThumb src={src} alt={formData.galleryCaptions?.[idx] || `Photo ${idx + 1}`} />
                  {formData.galleryCaptions?.[idx] && (
                    <p className="text-xs text-muted-foreground">{formData.galleryCaptions[idx]}</p>
                  )}
                  {editing && (
                    <Button variant="outline" size="sm" type="button" onClick={() => handleRemovePhoto(idx)}>Remove</Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No photos yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Stats & Performance */}
      <Card>
        <CardHeader>
          <CardTitle>Performance Stats</CardTitle>
          <CardDescription>Your service statistics</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/10 rounded-lg">
                <CheckCircle className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{profile?.completedJobs || 0}</p>
                <p className="text-sm text-muted-foreground">Jobs Completed</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="p-3 bg-yellow-500/10 rounded-lg">
                <Star className="h-6 w-6 text-yellow-500 fill-yellow-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{averageRatingDisplay}</p>
                <p className="text-sm text-muted-foreground">
                  Average Rating{reviewSummary.totalReviews ? ` · ${reviewSummary.totalReviews} review${reviewSummary.totalReviews === 1 ? '' : 's'}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-500/10 rounded-lg">
                <Award className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{profile?.badges?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Badges Earned</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Feedback</CardTitle>
          <CardDescription>What customers are saying about your work</CardDescription>
        </CardHeader>
        <CardContent>
          {reviewsLoading ? (
            <div className="space-y-4">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No reviews yet. Complete bookings and request feedback to build your reputation.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Star className="h-6 w-6 text-yellow-500 fill-yellow-500" />
                  <span className="text-xl font-semibold">{averageRatingDisplay}</span>
                </div>
                <span className="text-sm text-muted-foreground">
                  Based on {reviewSummary.totalReviews} review{reviewSummary.totalReviews === 1 ? '' : 's'}
                </span>
              </div>
              <Separator />
              {reviews.map((review, idx) => (
                <div key={review.id || idx} className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{review.serviceType}</p>
                      <p className="text-sm text-muted-foreground">
                        {review.userName} • {formatDate(review.completedDate)}
                      </p>
                    </div>
                    {typeof review.rating === 'number' && (
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                        <span className="font-medium">{review.rating.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                  {review.feedback && (
                    <p className="text-sm text-muted-foreground">{review.feedback}</p>
                  )}
                  {idx !== reviews.length - 1 && <Separator className="mt-4" />}
                </div>
              ))}
            </div>
          )}
          {reviewsError && (
            <p className="mt-4 text-sm text-destructive">{reviewsError}</p>
          )}
        </CardContent>
      </Card>

      {/* Badges & Achievements */}
      {profile?.badges && profile.badges.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Badges & Achievements</CardTitle>
            <CardDescription>Your earned badges</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {profile.badges.map((badge: string, index: number) => (
                <Badge key={index} variant="secondary" className="text-sm py-2 px-4">
                  <Award className="h-4 w-4 mr-2" />
                  {badge}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Verification Status */}
      <Card>
        <CardHeader>
          <CardTitle>Account Status</CardTitle>
          <CardDescription>Verification and account settings</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {profile?.verified ? (
                <>
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  <span className="font-medium text-green-600">Verified Provider</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-5 w-5 text-yellow-500" />
                  <span className="font-medium text-yellow-600">Verification Pending</span>
                </>
              )}
            </div>
            {!profile?.verified && (
              <Button variant="outline">Submit for Verification</Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
