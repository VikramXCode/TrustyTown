// UserProfile.tsx - Part 2: Additional Tab Content and Dialogs
// This content should be added to the main UserProfile.tsx file after the Personal Info tab

/* 
ADDRESS TAB - Add after Personal Info tab closing

{activeTab === 'addresses' && (
  <Card className="backdrop-blur-sm bg-white/90 border-violet-100 shadow-lg">
    <CardHeader>
      <div className="flex items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-violet-600" />
            Address Management
          </CardTitle>
          <CardDescription>Manage your saved addresses for faster booking</CardDescription>
        </div>
        <Button onClick={() => {
          setEditingAddress(null);
          setAddressForm({ label: 'Home', street: '', city: '', pincode: '', state: '', isPrimary: false });
          setShowAddressDialog(true);
        }}>
          <Plus className="h-4 w-4 mr-2" />
          Add Address
        </Button>
      </div>
    </CardHeader>
    <CardContent>
      {userData.addresses && userData.addresses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {userData.addresses.map((address) => (
            <Card
              key={address._id}
              className={`relative ${
                address.isPrimary
                  ? 'border-violet-500 border-2'
                  : 'border-gray-200'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {address.label === 'Home' && <Home className="h-4 w-4 text-violet-600" />}
                    {address.label === 'Office' && <Briefcase className="h-4 w-4 text-violet-600" />}
                    {address.label === 'Other' && <MapPinned className="h-4 w-4 text-violet-600" />}
                    <span className="font-semibold">{address.label}</span>
                  </div>
                  {address.isPrimary && (
                    <Badge className="bg-violet-500">Primary</Badge>
                  )}
                </div>
                <p className="text-sm text-gray-600 mb-1">{address.street}</p>
                <p className="text-sm text-gray-600 mb-3">
                  {address.city}, {address.state} - {address.pincode}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingAddress(address);
                      setAddressForm({
                        label: address.label,
                        street: address.street,
                        city: address.city,
                        pincode: address.pincode,
                        state: address.state,
                        isPrimary: address.isPrimary,
                      });
                      setShowAddressDialog(true);
                    }}
                  >
                    <Edit2 className="h-3 w-3 mr-1" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDeleteAddress(address._id)}
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <MapPin className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 mb-4">No addresses saved yet</p>
          <Button onClick={() => setShowAddressDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Your First Address
          </Button>
        </div>
      )}
    </CardContent>
  </Card>
)}

SETTINGS TAB - Continue with notification preferences, privacy settings, etc.
HISTORY TAB - Service stats cards
PAYMENTS TAB - Wallet, payment method, transactions
SUPPORT TAB - Account info, support tickets

DIALOGS - Address Dialog, Delete Account Dialog, Support Ticket Dialog
*/

export {}; // This makes it a valid TypeScript module
