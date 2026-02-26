Page({
  data: {
    newFriendRequests: [],
    userInfo: null,
    isProcessing: false,
    isLoading: true
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({ userInfo, isLoading: true }, () => {
        this.loadFriendRequests();
      });
    }
  },

  onShow() {
    // 页面显示时刷新请求列表
    if (this.data.userInfo) {
      this.loadFriendRequests();
    }
  },

  // 调用 friend-request 云函数获取待同意的请求
  loadFriendRequests() {
    const userId = this.data.userInfo._id;
    return new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'friend-request',
        data: { userId },
        success: res => {
          if (res.result && res.result.success) {
            this.setData({ 
              newFriendRequests: res.result.data,
              isLoading: false
            });
            resolve(res.result.data);
          } else {
            this.setData({ 
              newFriendRequests: [],
              isLoading: false
            });
            resolve([]);
          }
        },
        fail: err => {
          console.error('获取请求失败', err);
          wx.showToast({ title: '网络异常', icon: 'none' });
          this.setData({ isLoading: false });
          reject(err);
        }
      });
    });
  },

  // 接受好友请求
  acceptRequest(e) {
    if (this.data.isProcessing) return;

    const request = e.currentTarget.dataset.request;
    const { _id: requestId, userId: requesterId, avatarUrl, nickName, reason } = request;
    const self = this.data.userInfo;

    this.setData({ isProcessing: true });

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: true,
        userId: self._id,
        friendId: requesterId,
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
        if (res.result && res.result.success) {
          wx.showToast({ title: '添加成功', icon: 'success' });

          // 发送申请理由到聊天页面作为验证消息
          if (reason) {
            this.sendVerifyMessage(requesterId, reason, nickName);
          }

          // 刷新我的好友页面
          const pages = getCurrentPages();
          const mySettingPage = pages.find(p => p.route === 'pages/my_setting/index');
          if (mySettingPage) {
            mySettingPage.loadFriendsFromCloud();
          }

          // 延迟后返回上一页
          setTimeout(() => {
            // 检查是否还有未处理的请求
            const remainingRequests = this.data.newFriendRequests.filter(r => r._id !== requestId);
            if (remainingRequests.length === 0) {
              // 没有更多请求，返回好友页面
              wx.navigateBack({
                success: () => {
                  // 通知好友页面刷新
                  if (mySettingPage) {
                    mySettingPage.loadFriendsFromCloud();
                    mySettingPage.loadFriendRequests();
                  }
                }
              });
            } else {
              // 还有未处理的请求，更新列表
              this.setData({
                newFriendRequests: remainingRequests,
                isProcessing: false
              });
            }
          }, 800);
        } else {
          wx.showToast({ title: res.result.message || '添加失败', icon: 'none' });
          this.setData({ isProcessing: false });
        }
      },
      fail: err => {
        console.error('接受请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
        this.setData({ isProcessing: false });
      }
    });
  },

  // 发送验证消息到聊天
  sendVerifyMessage(friendId, reason, friendNickName) {
    const self = this.data.userInfo;
    const chat_id = this.generateChatId(self._id, friendId);

    const verifyMessage = {
      from: '系统',
      content: reason,
      type: 'system',
      time: new Date().toLocaleTimeString(),
      avatar: '/img/xtxx.jpg'
    };

    // 调用云函数存储消息
    wx.cloud.callFunction({
      name: 'chat',
      data: { chat_id, message: verifyMessage },
      success: res => {
        console.log('验证消息发送成功', res);
      },
      fail: err => {
        console.error('验证消息发送失败', err);
      }
    });
  },

  // 生成唯一 chat_id
  generateChatId(userId1, userId2) {
    return [userId1, userId2].sort().join('_');
  },

  // 拒绝好友请求
  rejectRequest(e) {
    if (this.data.isProcessing) return;

    const request = e.currentTarget.dataset.request;
    const { _id: requestId } = request;

    wx.showModal({
      title: '确认拒绝',
      content: '确定要拒绝该好友申请吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({ isProcessing: true });

          wx.cloud.callFunction({
            name: 'deal-request',
            data: {
              requestId: requestId,
              agree: false
            },
            success: res => {
              if (res.result && res.result.success) {
                wx.showToast({ title: '已拒绝', icon: 'none' });

                // 更新列表
                const remainingRequests = this.data.newFriendRequests.filter(r => r._id !== requestId);
                this.setData({
                  newFriendRequests: remainingRequests,
                  isProcessing: false
                });

                // 刷新我的好友页面
                const pages = getCurrentPages();
                const mySettingPage = pages.find(p => p.route === 'pages/my_setting/index');
                if (mySettingPage) {
                  mySettingPage.loadFriendRequests();
                }
              } else {
                wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
                this.setData({ isProcessing: false });
              }
            },
            fail: err => {
              console.error('拒绝请求失败', err);
              wx.showToast({ title: '网络异常', icon: 'none' });
              this.setData({ isProcessing: false });
            }
          });
        }
      }
    });
  },

  // 跳转到历史记录页面
  navigateToHistory() {
    wx.navigateTo({
      url: '/pages/newfriends/history'
    });
  },

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
});
