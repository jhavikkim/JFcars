import Image from 'next/image';
import { useMemo, useState } from 'react';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { vehicleImageLimit } from '@/lib/storefront-content';
import {
  type Car,
  cars,
  formValue,
  formImages,
} from '@/components/jfcars/config';
import {
  galleryUploadConcurrency,
  uploadMedia,
  type UploadProgress,
} from './upload-media';
import { AddVehicleForm, EditVehicleForm } from './vehicle-forms';

const adminInventoryPageSize = 20;

export function useAdminInventory({
  inventory,
  setInventory,
  active,
}: {
  inventory: Car[];
  setInventory: (cars: Car[]) => void;
  active: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [editingPhotos, setEditingPhotos] = useState<Car | null>(null);
  const [addVehicleImages, setAddVehicleImages] = useState<string[]>([]);
  const [editVehicleImages, setEditVehicleImages] = useState<string[]>([]);
  const [vehicleUploading, setVehicleUploading] = useState(false);
  const [vehicleUploadProgress, setVehicleUploadProgress] =
    useState<UploadProgress | null>(null);
  const [vehicleUploadError, setVehicleUploadError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Car | null>(null);
  const [inventoryQuery, setInventoryQuery] = useState('');
  const [inventorySource, setInventorySource] = useState<
    'all' | 'local' | 'abroad'
  >('all');
  const [inventoryVisibility, setInventoryVisibility] = useState<
    'all' | 'live' | 'hidden'
  >('all');
  const [inventoryPage, setInventoryPage] = useState(1);
  const [adminAddOrigin, setAdminAddOrigin] = useState<'local' | 'abroad'>(
    'local',
  );
  const [adminEditOrigin, setAdminEditOrigin] = useState<'local' | 'abroad'>(
    'local',
  );
  const [adminAddCountry, setAdminAddCountry] = useState(
    'Republic of the Congo',
  );
  const [adminEditCountry, setAdminEditCountry] = useState(
    'Republic of the Congo',
  );
  const filteredInventory = useMemo(() => {
    const normalizedQuery = inventoryQuery.trim().toLowerCase();
    return inventory.filter((car) => {
      const source = car.origin || 'local';
      const location =
        source === 'abroad'
          ? car.importRegion || car.location
          : [car.country, car.city || car.location].filter(Boolean).join(' ');
      return (
        (!normalizedQuery ||
          `${car.make} ${car.model} ${car.year} ${car.body} ${car.fuel} ${location}`
            .toLowerCase()
            .includes(normalizedQuery)) &&
        (inventorySource === 'all' || source === inventorySource) &&
        (inventoryVisibility === 'all' ||
          (inventoryVisibility === 'hidden' ? car.hidden : !car.hidden))
      );
    });
  }, [inventory, inventoryQuery, inventorySource, inventoryVisibility]);
  const inventoryPageCount = Math.max(
    1,
    Math.ceil(filteredInventory.length / adminInventoryPageSize),
  );
  const safeInventoryPage = Math.min(inventoryPage, inventoryPageCount);
  const pagedInventory = filteredInventory.slice(
    (safeInventoryPage - 1) * adminInventoryPageSize,
    safeInventoryPage * adminInventoryPageSize,
  );
  const uploadVehiclePhotos = async (files: File[], target: 'add' | 'edit') => {
    const currentImages =
      target === 'add' ? addVehicleImages : editVehicleImages;
    const selected = files.slice(
      0,
      Math.max(0, vehicleImageLimit - currentImages.length),
    );
    if (!selected.length) return;
    setVehicleUploading(true);
    setVehicleUploadError('');
    setVehicleUploadProgress({
      completed: 0,
      failed: 0,
      percent: 0,
      total: selected.length,
    });
    const uploaded: string[] = [];
    const errors: string[] = [];
    const progressByFile = new Map<number, number>();
    let completed = 0;
    let nextFile = 0;
    const updateProgress = () => {
      const loadedBytes = Array.from(progressByFile.values()).reduce(
        (total, bytes) => total + bytes,
        0,
      );
      const totalBytes = selected.reduce((total, file) => total + file.size, 0);
      setVehicleUploadProgress({
        completed,
        failed: errors.length,
        percent: totalBytes
          ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100))
          : 0,
        total: selected.length,
      });
    };
    const worker = async () => {
      while (nextFile < selected.length) {
        const index = nextFile++;
        const file = selected[index];
        try {
          uploaded[index] = (
            await uploadMedia(file, 'vehicle', (loaded) => {
              progressByFile.set(index, Math.min(loaded, file.size));
              updateProgress();
            })
          ).url;
        } catch (error) {
          errors.push(
            `${file.name}: ${error instanceof Error ? error.message : 'upload failed'}`,
          );
        } finally {
          progressByFile.set(index, file.size);
          completed += 1;
          updateProgress();
        }
      }
    };
    try {
      await Promise.all(
        Array.from(
          { length: Math.min(galleryUploadConcurrency, selected.length) },
          () => worker(),
        ),
      );
      const successfulUploads = uploaded.filter(Boolean);
      if (successfulUploads.length) {
        const update = (current: string[]) =>
          Array.from(new Set([...current, ...successfulUploads])).slice(
            0,
            vehicleImageLimit,
          );
        if (target === 'add') setAddVehicleImages(update);
        else setEditVehicleImages(update);
      }
      const skipped = files.length - selected.length;
      if (errors.length || skipped > 0) {
        setVehicleUploadError(
          [
            errors.length
              ? `${errors.length} of ${selected.length} uploads failed. ${errors.slice(0, 3).join(' · ')}`
              : '',
            skipped > 0
              ? `${skipped} file${skipped === 1 ? ' was' : 's were'} skipped (maximum ${vehicleImageLimit} photos).`
              : '',
          ]
            .filter(Boolean)
            .join(' '),
        );
      }
    } finally {
      setVehicleUploading(false);
      setVehicleUploadProgress(null);
    }
  };
  const updatePrice = (id: number, price: number) =>
    setInventory(inventory.map((c) => (c.id === id ? { ...c, price } : c)));
  const addCar = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const image = formValue(d, 'image', cars[0].image);
    const origin = formValue(d, 'origin', 'local') as 'local' | 'abroad';
    const city = formValue(d, 'city');
    const importRegion = formValue(d, 'importRegion', 'Europe') as
      | 'Europe'
      | 'Asia'
      | 'America';
    setInventory([
      ...inventory,
      {
        id: Date.now(),
        make: formValue(d, 'make'),
        model: formValue(d, 'model'),
        year: Number(formValue(d, 'year')),
        price: Number(formValue(d, 'price')),
        km: Number(formValue(d, 'km')),
        fuel: formValue(d, 'fuel'),
        body: formValue(d, 'body'),
        origin,
        country: origin === 'local' ? formValue(d, 'country') : undefined,
        city: origin === 'local' ? city : undefined,
        importRegion:
          origin === 'abroad' ? importRegion || undefined : undefined,
        location: origin === 'abroad' ? importRegion || 'Europe' : city,
        engineLitres: Number(formValue(d, 'engineLitres', '0')),
        sellerType: formValue(d, 'sellerType', 'Dealer') as Car['sellerType'],
        verified: d.has('verified'),
        available: d.has('available'),
        rentable: origin === 'local' && d.has('rentable'),
        dailyRate:
          origin === 'local' && d.has('rentable')
            ? Number(formValue(d, 'dailyRate', '0'))
            : undefined,
        listedDaysAgo: Number(formValue(d, 'listedDaysAgo', '0')),
        color: formValue(d, 'color', 'Black'),
        transmission: formValue(d, 'transmission', 'Automatic'),
        drivetrain: formValue(d, 'drivetrain', 'FWD'),
        doors: Number(formValue(d, 'doors', '5')),
        seats: Number(formValue(d, 'seats', '5')),
        image,
        images: formImages(d, image),
        badge: formValue(d, 'badge', 'New listing'),
      },
    ]);
    setAddVehicleImages([]);
    setVehicleUploadError('');
    setAdding(false);
  };
  const saveVehicleEdit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    if (!editingPhotos) return;
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const image = formValue(data, 'image', editingPhotos.image);
    const origin = formValue(
      data,
      'origin',
      editingPhotos.origin || 'local',
    ) as 'local' | 'abroad';
    const city = formValue(
      data,
      'city',
      editingPhotos.city || editingPhotos.location,
    );
    const importRegion = formValue(
      data,
      'importRegion',
      editingPhotos.importRegion || 'Europe',
    ) as 'Europe' | 'Asia' | 'America';
    setInventory(
      inventory.map((car) =>
        car.id === editingPhotos.id
          ? {
              ...car,
              make: formValue(data, 'make', car.make),
              model: formValue(data, 'model', car.model),
              year: Number(formValue(data, 'year', String(car.year))),
              price: Number(formValue(data, 'price', String(car.price))),
              km: Number(formValue(data, 'km', String(car.km))),
              fuel: formValue(data, 'fuel', car.fuel),
              body: formValue(data, 'body', car.body),
              color: formValue(data, 'color', car.color || 'Black'),
              transmission: formValue(
                data,
                'transmission',
                car.transmission || 'Automatic',
              ),
              drivetrain: formValue(
                data,
                'drivetrain',
                car.drivetrain || 'FWD',
              ),
              badge: formValue(data, 'badge', car.badge),
              doors: Number(formValue(data, 'doors', String(car.doors || 5))),
              seats: Number(formValue(data, 'seats', String(car.seats || 5))),
              origin,
              country:
                origin === 'local'
                  ? formValue(
                      data,
                      'country',
                      car.country || 'Republic of the Congo',
                    )
                  : undefined,
              city: origin === 'local' ? city : undefined,
              importRegion: origin === 'abroad' ? importRegion : undefined,
              location: origin === 'abroad' ? importRegion : city,
              engineLitres: Number(
                formValue(data, 'engineLitres', String(car.engineLitres || 0)),
              ),
              sellerType: formValue(
                data,
                'sellerType',
                car.sellerType || 'Dealer',
              ) as Car['sellerType'],
              verified: data.has('verified'),
              available: data.has('available'),
              rentable: origin === 'local' && data.has('rentable'),
              dailyRate:
                origin === 'local' && data.has('rentable')
                  ? Number(
                      formValue(data, 'dailyRate', String(car.dailyRate || 0)),
                    )
                  : undefined,
              listedDaysAgo: Number(
                formValue(
                  data,
                  'listedDaysAgo',
                  String(car.listedDaysAgo || 0),
                ),
              ),
              image,
              images: formImages(data, image),
            }
          : car,
      ),
    );
    setEditVehicleImages([]);
    setVehicleUploadError('');
    setEditingPhotos(null);
  };
  const table = active ? (
    <>
      <>
        <div className="admin-toolbar">
          <div>
            <h3>Vehicle inventory</h3>
            <p>Edit canonical XAF pricing, availability and listing details.</p>
          </div>
          <button
            onClick={() => {
              setAddVehicleImages([]);
              setVehicleUploadError('');
              setAdminAddOrigin('local');
              setAdding(true);
            }}
          >
            <Plus />
            Add vehicle
          </button>
        </div>
        <div className="admin-inventory-filters">
          <label>
            <span>Search inventory</span>
            <input
              type="search"
              value={inventoryQuery}
              placeholder="Make, model, location, fuel…"
              onChange={(event) => {
                setInventoryQuery(event.target.value);
                setInventoryPage(1);
              }}
            />
          </label>
          <label>
            <span>Stock source</span>
            <select
              value={inventorySource}
              onChange={(event) => {
                setInventorySource(
                  event.target.value as 'all' | 'local' | 'abroad',
                );
                setInventoryPage(1);
              }}
            >
              <option value="all">All sources</option>
              <option value="local">Local stock</option>
              <option value="abroad">Abroad stock</option>
            </select>
          </label>
          <label>
            <span>Storefront status</span>
            <select
              value={inventoryVisibility}
              onChange={(event) => {
                setInventoryVisibility(
                  event.target.value as 'all' | 'live' | 'hidden',
                );
                setInventoryPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="live">Live</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>
          <b>
            {filteredInventory.length} of {inventory.length} vehicles
          </b>
        </div>
        <div className="admin-table">
          <div className="admin-row head">
            <span>Vehicle</span>
            <span>Category</span>
            <span>Price (XAF)</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          {pagedInventory.map((c) => (
            <div className="admin-row" key={c.id}>
              <span className="vehicle-cell">
                <Image
                  src={c.image}
                  alt=""
                  width={160}
                  height={100}
                  unoptimized
                  loading="lazy"
                  decoding="async"
                  sizes="80px"
                />
                <b>
                  {c.make} {c.model}
                </b>
                <small>#{String(c.id).slice(-4)}</small>
              </span>
              <span>
                <b>
                  {c.body} · {c.fuel}
                </b>
                <small className="admin-stock-location">
                  {(c.origin || 'local') === 'abroad'
                    ? `Abroad · ${c.importRegion || c.location}`
                    : `Local · ${[c.city || c.location, c.country]
                        .filter(Boolean)
                        .join(', ')}`}
                </small>
              </span>
              <span className="price-edit">
                FCFA
                <input
                  type="number"
                  value={c.price}
                  onChange={(e) => updatePrice(c.id, Number(e.target.value))}
                />
              </span>
              <span>
                <i className={c.hidden ? 'live-dot hidden' : 'live-dot'} />
                {c.hidden ? 'Hidden' : 'Live'}
                <small className="admin-stock-location">
                  {c.available === false ? 'Unavailable' : 'In stock'}
                  {c.rentable ? ' · Rental' : ''}
                </small>
              </span>
              <span className="row-actions">
                <button
                  title="Edit listing"
                  onClick={() => {
                    setAdminEditCountry(c.country || 'Republic of the Congo');
                    setEditVehicleImages(
                      Array.from(
                        new Set([c.image, ...(c.images || [])].filter(Boolean)),
                      ),
                    );
                    setVehicleUploadError('');
                    setAdminEditOrigin(c.origin || 'local');
                    setEditingPhotos(c);
                  }}
                >
                  <Plus />
                </button>
                <button
                  title={c.hidden ? 'Publish listing' : 'Hide listing'}
                  onClick={() =>
                    setInventory(
                      inventory.map((item) =>
                        item.id === c.id
                          ? {
                              ...item,
                              hidden: !item.hidden,
                              badge:
                                item.hidden && item.badge === 'Pending review'
                                  ? 'New listing'
                                  : item.badge,
                            }
                          : item,
                      ),
                    )
                  }
                >
                  {c.hidden ? <Eye /> : <EyeOff />}
                </button>
                <button title="Delete" onClick={() => setPendingDelete(c)}>
                  <Trash2 />
                </button>
              </span>
            </div>
          ))}
          {!pagedInventory.length && (
            <p className="admin-empty-state">
              No vehicles match these inventory filters.
            </p>
          )}
        </div>
        {inventoryPageCount > 1 && (
          <nav className="admin-pagination" aria-label="Inventory pages">
            <button
              type="button"
              disabled={safeInventoryPage === 1}
              onClick={() => setInventoryPage(safeInventoryPage - 1)}
            >
              Previous
            </button>
            <span>
              Page {safeInventoryPage} of {inventoryPageCount}
            </span>
            <button
              type="button"
              disabled={safeInventoryPage === inventoryPageCount}
              onClick={() => setInventoryPage(safeInventoryPage + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </>
    </>
  ) : null;
  const dialogs = (
    <>
      {pendingDelete && (
        <div className="admin-modal admin-confirm-modal" role="presentation">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
          >
            <Trash2 />
            <h3 id="delete-title">Delete this vehicle?</h3>
            <p>
              {pendingDelete.make} {pendingDelete.model} will be removed from
              the storefront and the shared database. This cannot be undone.
            </p>
            <span>
              <button type="button" onClick={() => setPendingDelete(null)}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setInventory(
                    inventory.filter((car) => car.id !== pendingDelete.id),
                  );
                  setPendingDelete(null);
                }}
              >
                Delete vehicle
              </button>
            </span>
          </div>
        </div>
      )}
      {adding && (
        <AddVehicleForm
          origin={adminAddOrigin}
          setOrigin={setAdminAddOrigin}
          country={adminAddCountry}
          setCountry={setAdminAddCountry}
          images={addVehicleImages}
          setImages={setAddVehicleImages}
          vehicleUploading={vehicleUploading}
          vehicleUploadProgress={vehicleUploadProgress}
          vehicleUploadError={vehicleUploadError}
          onFiles={(files) => void uploadVehiclePhotos(files, 'add')}
          onSubmit={addCar}
          onClose={() => {
            setAdding(false);
            setVehicleUploadError('');
          }}
        />
      )}
      {editingPhotos && (
        <EditVehicleForm
          editingPhotos={editingPhotos}
          origin={adminEditOrigin}
          setOrigin={setAdminEditOrigin}
          country={adminEditCountry}
          setCountry={setAdminEditCountry}
          images={editVehicleImages}
          setImages={setEditVehicleImages}
          vehicleUploading={vehicleUploading}
          vehicleUploadProgress={vehicleUploadProgress}
          vehicleUploadError={vehicleUploadError}
          onFiles={(files) => void uploadVehiclePhotos(files, 'edit')}
          onSubmit={saveVehicleEdit}
          onClose={() => {
            setEditingPhotos(null);
            setEditVehicleImages([]);
            setVehicleUploadError('');
          }}
        />
      )}
    </>
  );
  return { table, dialogs };
}
