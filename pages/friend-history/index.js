Page({
  data: {
    sentRequests: [],
    receivedRequests: [],
    userInfo: null,
    activeTab: 'received'
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({ userInfo }, () => {
        this.loadHistory();
      });
    }
  },

  onShow() {
    if (this.data.userInfo) {
      this.loadHistory();
    }
  },

  loadHistory() {
    const userId = this.data.userInfo._id;
    wx.showLoading({ title: '加载中...' });
    
    wx.cloud.callFunction({
      name: 'friend-request-history',
      data: { userId },
      success: res => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          this.setData({
            sentRequests: res.result.data.sent,
            receivedRequests: res.result.data.received
          });
        } else {
          wx.showToast({ title: '加载失败', icon: 'none' });
        }
      },
      fail: err => {
        wx.hideLoading();
        console.error('获取历史记录失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
  },

  generateChatId(userId1, userId2) {
    return [userId1, userId2].sort().join('_');
  },

  sendWelcomeMessage(userInfo, friendInfo, reason) {
    const chat_id = this.generateChatId(userInfo._id, friendInfo.id);
    
    const welcomeMessage = {
      from: '系统消息',
      content: `你们已成为好友！申请理由：${reason || '无'}`,
      type: 'text',
      time: new Date().toLocaleTimeString(),
      avatar: '/img/xtxx.jpg'
    };

    wx.cloud.callFunction({
      name: 'chat',
      data: { chat_id, message: welcomeMessage },
      success: () => {
        console.log('欢迎消息发送成功');
      },
      fail: err => {
        console.error('欢迎消息发送失败', err);
      }
    });
  },

  reAcceptRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId, userId: requesterId, friendId, nickName, avatarUrl, reason } = request;
    const self = this.data.userInfo;

    const actualFriendId = requesterId || friendId;

    wx.showModal({
      title: '确认操作',
      content: '确定要通过该好友申请吗？',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });
          
          wx.cloud.callFunction({
            name: 'update-rejected-request',
            data: {
              requestId: requestId,
              userId: self._id,
              friendId: actualFriendId,
              userInfo: {
                nickName: self.nickName,
                avatarUrl: self.avatarUrl
              },
              friendInfo: {
                nickName,
                avatarUrl
              }
            },
            success: res => {
              wx.hideLoading();
              if (res.result && res.result.success) {
                this.sendWelcomeMessage(
                  self,
                  { id: actualFriendId, nickName, avatarUrl },
                  reason
                );
                
                wx.showToast({ 
                  title: '已通过申请', 
                  icon: 'success',
                  duration: 1500
                });
                
                setTimeout(() => {
                  this.loadHistory();
                }, 1500);
              } else {
                wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
              }
            },
            fail: err => {
              wx.hideLoading();
              console.error('重新通过申请失败', err);
              wx.showToast({ title: '网络异常', icon: 'none' });
            }
          });
        }
      }
    });
  },

  formatDate(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
});
