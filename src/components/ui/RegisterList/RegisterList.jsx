"use client";

import { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";
import Loading from "@/components/common/Loading/Loading";
import useUsers from "@/hooks/Register/useUsers";
import useRegisterActions from "@/hooks/Register/useRegisterActions";
import useCompanies from "@/hooks/Register/useCompanies";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import { toTitleCase } from "@/utils/formatName/formatName";

const Title = dynamic(() => import("@/components/common/Title/Title"));
const AssignPopup = dynamic(() =>
  import("@/components/ui/RegisterList/AssignPopup/AssignPopup")
);
const UserTable = dynamic(() =>
  import("@/components/ui/RegisterList/UserTable/UserTable")
);
const CompanyViewPopup = dynamic(() =>
  import("@/components/ui/RegisterList/CompanyViewPopup/CompanyViewPopup")
);
const EditUserPopup = dynamic(() =>
  import("@/components/ui/RegisterList/EditUserPopup/EditUserPopup")
);

export default function RegisterList() {
  const { users, fetchUsers, loadingUsers } = useUsers();
  const { companies, loadingCompanies, companiesError } = useCompanies();
  const [viewingUser, setViewingUser] = useState(null);
  const [viewingCompanies, setViewingCompanies] = useState([]);
  const [viewOpen, setViewOpen] = useState(false);
  
  const [editingUser, setEditingUser] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        const { mobile } = JSON.parse(storedUser);
        const adminMobiles = process.env.NEXT_PUBLIC_ADMIN_MOBILES?.split(",") || [];
        setIsAdmin(adminMobiles.includes(String(mobile)));
      }
    }
  }, []);

  const handleEditUser = (user) => {
    if (!isAdmin) return;
    setEditingUser(user);
    setEditOpen(true);
  };

  const handleViewUserCompanies = async (user) => {
    try {
      const res = await axiosInstance.get(
        `/user-companies?mobile=${user.mobile}`
      );
      setViewingUser(toTitleCase(user.name));
      setViewingCompanies(res.data.companies || []);
      setViewOpen(true);
    } catch (err) {
      console.error("Error loading companies:", err);
    }
  };

  const registerActions = useRegisterActions({
    companies,
    fetchUsers,
    loadingCompanies,
    companiesError,
  });

  const {
    open,
    selectedUser,
    handleOpenPopup,
    handleClosePopup,
    handleSave,
    handleDeleteUser,
    saving,
    selectedCompanies,
    selectedLocations,
    handleCompanyChange,
    handleRemoveCompany,
    handleLocationToggle,
    handleSelectAllLocations,
    handleDeselectAllLocations,
    isAllLocationsSelected,
  } = registerActions;

  return (
    <Suspense fallback={<Loading />}>
      <div
        className="p-4 m-4 w-full max-w-6xl mx-auto rounded-xl shadow-lg 
                      bg-white dark:bg-gray-900 
                      text-gray-900 dark:text-gray-100 
                      transition-colors duration-300"
      >
        <div className="flex justify-between items-center mb-6">
          <Title text="Registered Users" />
          {(loadingUsers || loadingCompanies) && <Loading />}
        </div>

        <UserTable
          users={users}
          handleOpenPopup={handleOpenPopup}
          handleDeleteUser={handleDeleteUser}
          saving={saving}
          onView={handleViewUserCompanies}
          onEdit={isAdmin ? handleEditUser : null}
        />

        <AnimatePresence>
          {open && (
            <AssignPopup
              open={open}
              companies={companies}
              selectedUser={selectedUser}
              selectedCompanies={selectedCompanies}
              selectedLocations={selectedLocations}
              handleClosePopup={handleClosePopup}
              handleSave={handleSave}
              saving={saving}
              handleCompanyChange={handleCompanyChange}
              handleRemoveCompany={handleRemoveCompany}
              handleLocationToggle={handleLocationToggle}
              handleSelectAllLocations={handleSelectAllLocations}
              handleDeselectAllLocations={handleDeselectAllLocations}
              isAllLocationsSelected={isAllLocationsSelected}
            />
          )}
          {viewOpen && (
            <CompanyViewPopup
              open={viewOpen}
              onClose={() => setViewOpen(false)}
              userName={viewingUser}
              assignedCompanies={viewingCompanies}
            />
          )}
          {editOpen && (
             <EditUserPopup 
                open={editOpen}
                onClose={() => setEditOpen(false)}
                user={editingUser}
                onUpdate={fetchUsers}
             />
          )}
        </AnimatePresence>
      </div>
    </Suspense>
  );
}
