import { X } from 'lucide-react';
import type { Dispatch, SetStateAction, SyntheticEvent } from 'react';
import { citiesByCountry, type Car } from '@/components/jfcars/config';
import type { UploadProgress } from './upload-media';
import { VehicleMediaEditor } from './vehicle-media-editor';

type VehicleFormProps = {
  origin: 'local' | 'abroad';
  setOrigin: (value: 'local' | 'abroad') => void;
  country: string;
  setCountry: (value: string) => void;
  images: string[];
  setImages: Dispatch<SetStateAction<string[]>>;
  vehicleUploading: boolean;
  vehicleUploadProgress: UploadProgress | null;
  vehicleUploadError: string;
  onFiles: (files: File[]) => void;
  onSubmit: (event: SyntheticEvent<HTMLFormElement>) => void;
  onClose: () => void;
};

export function AddVehicleForm({
  origin,
  setOrigin,
  country,
  setCountry,
  images,
  setImages,
  vehicleUploading,
  vehicleUploadProgress,
  vehicleUploadError,
  onFiles,
  onSubmit,
  onClose,
}: VehicleFormProps) {
  return (
    <div className="admin-modal">
      <form onSubmit={onSubmit}>
        <button type="button" disabled={vehicleUploading} onClick={onClose}>
          <X />
        </button>
        <h3>Add a vehicle</h3>
        <div>
          <label>
            Make
            <input name="make" required />
          </label>
          <label>
            Model
            <input name="model" required />
          </label>
          <label>
            Year
            <input name="year" type="number" defaultValue="2024" required />
          </label>
          <label>
            Canonical price (FCFA / XAF)
            <input name="price" type="number" required />
          </label>
          <label>
            Mileage
            <input name="km" type="number" required />
          </label>
          <label>
            Fuel
            <select name="fuel">
              <option>Electric</option>
              <option>Hybrid</option>
              <option>Petrol</option>
              <option>Diesel</option>
            </select>
          </label>
          <label>
            Body
            <select name="body">
              <option>SUV</option>
              <option>Sedan</option>
              <option>Hatchback</option>
              <option>Wagon</option>
              <option>Coupe</option>
              <option>Pickup</option>
              <option>Van</option>
            </select>
          </label>
          <label>
            Stock source
            <select
              name="origin"
              value={origin}
              onChange={(event) =>
                setOrigin(event.target.value as 'local' | 'abroad')
              }
            >
              <option value="local">Local</option>
              <option value="abroad">Abroad</option>
            </select>
          </label>
          {origin === 'local' ? (
            <>
              <label>
                Local country
                <select
                  name="country"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                >
                  <option>Republic of the Congo</option>
                  <option>Angola</option>
                  <option>Cameroon</option>
                  <option>Gabon</option>
                  <option>DR Congo</option>
                </select>
              </label>
              <label>
                Local city
                <select name="city" key={country}>
                  {citiesByCountry[country].map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <label>
              Abroad region
              <select name="importRegion">
                <option>Europe</option>
                <option>Asia</option>
                <option>America</option>
              </select>
            </label>
          )}
          <label>
            Engine size (L; 0 electric)
            <input
              name="engineLitres"
              type="number"
              min="0"
              max="12"
              step="0.1"
              defaultValue="2"
              required
            />
          </label>
          <label>
            Seller type
            <select name="sellerType">
              <option>Dealer</option>
              <option>Private</option>
            </select>
          </label>
          <label>
            Listed days ago
            <input
              name="listedDaysAgo"
              type="number"
              min="0"
              defaultValue="0"
              required
            />
          </label>
          <label>
            Storefront badge
            <input name="badge" defaultValue="New listing" required />
          </label>
          <label className="admin-checkbox">
            <input name="verified" type="checkbox" /> Verified listing
          </label>
          <label className="admin-checkbox">
            <input name="available" type="checkbox" defaultChecked /> In stock
          </label>
          {origin === 'local' && (
            <>
              <label className="admin-checkbox">
                <input name="rentable" type="checkbox" /> Available to rent
              </label>
              <label>
                Daily rental rate (FCFA)
                <input
                  name="dailyRate"
                  type="number"
                  min="1000"
                  step="1000"
                  defaultValue="45000"
                />
              </label>
            </>
          )}
          <label>
            Color
            <input name="color" defaultValue="Black" required />
          </label>
          <label>
            Transmission
            <select name="transmission">
              <option>Automatic</option>
              <option>Manual</option>
            </select>
          </label>
          <label>
            Drivetrain
            <select name="drivetrain">
              <option>FWD</option>
              <option>RWD</option>
              <option>AWD</option>
            </select>
          </label>
          <label>
            Doors
            <input
              name="doors"
              type="number"
              min="2"
              max="6"
              defaultValue="5"
              required
            />
          </label>
          <label>
            Seats
            <input
              name="seats"
              type="number"
              min="2"
              max="12"
              defaultValue="5"
              required
            />
          </label>
          <VehicleMediaEditor
            images={images}
            setImages={setImages}
            uploading={vehicleUploading}
            progress={vehicleUploadProgress}
            error={vehicleUploadError}
            onFiles={onFiles}
          />
          <label>
            Main photo URL
            <input
              name="image"
              value={images[0] || ''}
              placeholder="Upload a photo or paste an HTTPS URL"
              onChange={(event) => {
                const value = event.target.value;
                setImages((current) =>
                  value ? [value, ...current.slice(1)] : current.slice(1),
                );
              }}
              required
            />
          </label>
          <label>
            Additional photo URLs
            <textarea
              name="images"
              value={images.slice(1).join('\n')}
              placeholder="One URL per line"
              onChange={(event) =>
                setImages((current) => [
                  current[0] || '',
                  ...event.target.value
                    .split('\n')
                    .map((value) => value.trim())
                    .filter(Boolean),
                ])
              }
            />
          </label>
        </div>
        <button className="save-listing" disabled={vehicleUploading}>
          {vehicleUploading ? 'Uploading photos…' : 'Publish listing'}
        </button>
      </form>
    </div>
  );
}

export function EditVehicleForm({
  origin,
  setOrigin,
  country,
  setCountry,
  images,
  setImages,
  vehicleUploading,
  vehicleUploadProgress,
  vehicleUploadError,
  onFiles,
  onSubmit,
  onClose,
  editingPhotos,
}: VehicleFormProps & { editingPhotos: Car }) {
  return (
    <div className="admin-modal">
      <form onSubmit={onSubmit}>
        <button type="button" disabled={vehicleUploading} onClick={onClose}>
          <X />
        </button>
        <h3>Edit vehicle listing</h3>
        <div>
          <label>
            Make
            <input name="make" defaultValue={editingPhotos.make} required />
          </label>
          <label>
            Model
            <input name="model" defaultValue={editingPhotos.model} required />
          </label>
          <label>
            Year
            <input
              name="year"
              type="number"
              defaultValue={editingPhotos.year}
              required
            />
          </label>
          <label>
            Canonical price (FCFA / XAF)
            <input
              name="price"
              type="number"
              defaultValue={editingPhotos.price}
              required
            />
          </label>
          <label>
            Mileage
            <input
              name="km"
              type="number"
              defaultValue={editingPhotos.km}
              required
            />
          </label>
          <label>
            Fuel
            <select name="fuel" defaultValue={editingPhotos.fuel}>
              <option>Electric</option>
              <option>Hybrid</option>
              <option>Petrol</option>
              <option>Diesel</option>
            </select>
          </label>
          <label>
            Body
            <select name="body" defaultValue={editingPhotos.body}>
              <option>SUV</option>
              <option>Sedan</option>
              <option>Hatchback</option>
              <option>Wagon</option>
              <option>Coupe</option>
              <option>Pickup</option>
              <option>Van</option>
            </select>
          </label>
          <label>
            Color
            <input name="color" defaultValue={editingPhotos.color || 'Black'} />
          </label>
          <label>
            Transmission
            <select
              name="transmission"
              defaultValue={editingPhotos.transmission || 'Automatic'}
            >
              <option>Automatic</option>
              <option>Manual</option>
            </select>
          </label>
          <label>
            Drivetrain
            <select
              name="drivetrain"
              defaultValue={editingPhotos.drivetrain || 'FWD'}
            >
              <option>FWD</option>
              <option>RWD</option>
              <option>AWD</option>
            </select>
          </label>
          <label>
            Storefront badge
            <input
              name="badge"
              defaultValue={editingPhotos.badge || 'New listing'}
              required
            />
          </label>
          <label>
            Doors
            <input
              name="doors"
              type="number"
              min="2"
              max="6"
              defaultValue={editingPhotos.doors || 5}
              required
            />
          </label>
          <label>
            Seats
            <input
              name="seats"
              type="number"
              min="2"
              max="12"
              defaultValue={editingPhotos.seats || 5}
              required
            />
          </label>
          <label>
            Stock source
            <select
              name="origin"
              value={origin}
              onChange={(event) =>
                setOrigin(event.target.value as 'local' | 'abroad')
              }
            >
              <option value="local">Local</option>
              <option value="abroad">Abroad</option>
            </select>
          </label>
          {origin === 'local' ? (
            <>
              <label>
                Local country
                <select
                  name="country"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                >
                  <option>Republic of the Congo</option>
                  <option>Angola</option>
                  <option>Cameroon</option>
                  <option>Gabon</option>
                  <option>DR Congo</option>
                </select>
              </label>
              <label>
                Local city
                <select
                  name="city"
                  key={country}
                  defaultValue={
                    citiesByCountry[country].includes(
                      editingPhotos.city || editingPhotos.location,
                    )
                      ? editingPhotos.city || editingPhotos.location
                      : citiesByCountry[country][0]
                  }
                >
                  {citiesByCountry[country].map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <label>
              Abroad region
              <select
                name="importRegion"
                defaultValue={editingPhotos.importRegion || 'Europe'}
              >
                <option>Europe</option>
                <option>Asia</option>
                <option>America</option>
              </select>
            </label>
          )}
          <label>
            Engine size (L; 0 electric)
            <input
              name="engineLitres"
              type="number"
              min="0"
              max="12"
              step="0.1"
              defaultValue={editingPhotos.engineLitres || 0}
              required
            />
          </label>
          <label>
            Seller type
            <select
              name="sellerType"
              defaultValue={editingPhotos.sellerType || 'Dealer'}
            >
              <option>Dealer</option>
              <option>Private</option>
            </select>
          </label>
          <label>
            Listed days ago
            <input
              name="listedDaysAgo"
              type="number"
              min="0"
              defaultValue={editingPhotos.listedDaysAgo || 0}
              required
            />
          </label>
          <label className="admin-checkbox">
            <input
              name="verified"
              type="checkbox"
              defaultChecked={editingPhotos.verified}
            />{' '}
            Verified listing
          </label>
          <label className="admin-checkbox">
            <input
              name="available"
              type="checkbox"
              defaultChecked={editingPhotos.available !== false}
            />{' '}
            In stock
          </label>
          {origin === 'local' && (
            <>
              <label className="admin-checkbox">
                <input
                  name="rentable"
                  type="checkbox"
                  defaultChecked={editingPhotos.rentable === true}
                />{' '}
                Available to rent
              </label>
              <label>
                Daily rental rate (FCFA)
                <input
                  name="dailyRate"
                  type="number"
                  min="1000"
                  step="1000"
                  defaultValue={editingPhotos.dailyRate || 45000}
                />
              </label>
            </>
          )}
          <VehicleMediaEditor
            images={images}
            setImages={setImages}
            uploading={vehicleUploading}
            progress={vehicleUploadProgress}
            error={vehicleUploadError}
            onFiles={onFiles}
          />
          <label>
            Main photo URL
            <input
              name="image"
              value={images[0] || ''}
              placeholder="Upload a photo or paste an HTTPS URL"
              onChange={(event) => {
                const value = event.target.value;
                setImages((current) =>
                  value ? [value, ...current.slice(1)] : current.slice(1),
                );
              }}
              required
            />
          </label>
          <label>
            Additional photo URLs
            <textarea
              name="images"
              value={images.slice(1).join('\n')}
              placeholder="One URL per line"
              onChange={(event) =>
                setImages((current) => [
                  current[0] || '',
                  ...event.target.value
                    .split('\n')
                    .map((value) => value.trim())
                    .filter(Boolean),
                ])
              }
            />
          </label>
        </div>
        <button className="save-listing" disabled={vehicleUploading}>
          {vehicleUploading ? 'Uploading photos…' : 'Save listing'}
        </button>
      </form>
    </div>
  );
}
