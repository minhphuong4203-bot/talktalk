# Friend Request Functionality Test

This document outlines how to test the friend request functionality, including sending requests and handling rejections.

## Testing Friend Request Button Reset After Rejection

### Prerequisites:
- Two test user accounts (User A and User B)
- Both users logged in on different browsers or incognito windows

### Test Procedure:

1. **User A: Send Friend Request**
   - Log in as User A
   - Navigate to the chat interface
   - Click the "+" button to open the Find Friends dialog
   - Search for User B by phone number
   - Click "Gửi yêu cầu kết bạn" (Send friend request)
   - Verify that the button becomes disabled and shows as sent

2. **User B: Reject Friend Request**
   - Log in as User B
   - Check for the friend request notification badge
   - Click on the badge to view friend requests
   - Click "Từ chối" (Reject) for User A's request
   - Verify that the request disappears from the list

3. **User A: Verify Button Reset**
   - Observe User A's interface without refreshing
   - The "Gửi yêu cầu kết bạn" button should return to its enabled state
   - Check browser console for log message: "Friend request rejected: [requestId]"

4. **User A: Send Another Request**
   - Click "Gửi yêu cầu kết bạn" again
   - Verify that the request is sent successfully

## Debugging Tips:

If the button does not reset to its enabled state after rejection:

1. Check socket connection:
   - Open browser console and verify "Socket connected!" message
   - Ensure both users have active socket connections

2. Verify event emission:
   - In User B's console, confirm that a socket event is emitted when rejecting
   - In User A's console, check for the "Friend request rejected" log message

3. Check request IDs:
   - Ensure the requestId and senderId in the rejection event match
   - Check that requestedUserId state is correctly updated in User A's component

4. Reset test:
   - If needed, refresh both browsers and start the test again
   - Consider checking the database to ensure friend requests are properly deleted

## Expected Results:

1. When User B rejects a friend request, User A's UI should immediately update
2. The "Gửi yêu cầu kết bạn" button should become enabled again
3. User A should be able to send another friend request to the same user
