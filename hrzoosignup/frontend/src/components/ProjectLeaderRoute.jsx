import { useContext } from 'react';
import { Navigate } from 'react-router';
import { AuthContext } from 'Components/AuthContextProvider';

export default function ProjectLeaderRoute({ sessionData, children }) {
  const { userDetails } = useContext(AuthContext)
  const user = sessionData?.userdetails || userDetails
  const isLead = user?.userproject_set?.some(item => item.role?.name === 'lead')
  return isLead ? children : <Navigate to="/ui/my-accounting" replace />
}
